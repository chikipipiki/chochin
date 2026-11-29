// @ts-check
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { isMap, isScalar, isSeq, parseDocument } from "yaml"
import { CliError } from "./repo.mjs"
import { SLUG_RE, YAML_STYLE, tagsFile, loadRecords, sectionContent, title, writeFrontmatter } from "./load.mjs"

/** @typedef {import("./load.mjs").AdrRecord} AdrRecord */
/** @typedef {{ name: string, covers: string, keywords: string[] }} Tag */
/** @typedef {{ file: string, doc: import("yaml").Document | null, tags: Map<string, Tag>, errors: string[] }} Vocabulary */

const TAG_KEYS = ["covers", "keywords"]

/** Words that name no concern, so as a keyword they'd find every record. */
export const GENERIC_WORDS = new Set(
  (
    "a an and are as at be by do does for from how if in into is it its of on or should so that the this to via " +
    "what when where which why with without change changes code fix handle make new support thing things use using way work"
  ).split(" "),
)

/**
 * Reads `tags.yaml`: a map of tag name to `{ covers, keywords }`. Problems are collected, not thrown,
 * so lint can report them; the tags that do parse are still usable.
 * @param {string} root @returns {Vocabulary}
 */
export function loadVocabulary(root) {
  const file = tagsFile(root)
  const path = join(root, file)
  if (!existsSync(path)) return { file, doc: null, tags: new Map(), errors: [`${file} is missing`] }
  const doc = parseDocument(readFileSync(path, "utf8"))
  if (doc.errors.length > 0) {
    return { file, doc, tags: new Map(), errors: doc.errors.map((e) => `${file}: ${e.message.split("\n")[0]}`) }
  }
  const raw = doc.toJS()
  /** @type {Map<string, Tag>} */
  const tags = new Map()
  /** @type {string[]} */
  const errors = []
  if (raw === null || raw === undefined) return { file, doc, tags, errors }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { file, doc, tags, errors: [`${file} must map each tag to { covers, keywords }`] }
  }
  for (const [name, def] of Object.entries(raw)) {
    const e = (/** @type {string} */ m) => errors.push(`tag ${name}: ${m}`)
    if (!SLUG_RE.test(name)) e("name must be lowercase words joined by -")
    if (!def || typeof def !== "object" || Array.isArray(def)) {
      e("must be a map with covers and keywords")
      continue
    }
    for (const key of Object.keys(def)) if (!TAG_KEYS.includes(key)) e(`unknown key "${key}"`)
    const covers = typeof def.covers === "string" ? def.covers.trim() : ""
    if (!covers) e("covers must say what the tag covers")
    const keywords = Array.isArray(def.keywords) ? def.keywords : []
    if (keywords.length === 0 || !keywords.every((k) => typeof k === "string" && k.trim() !== "")) {
      e("keywords must be a non-empty list of words")
    }
    const words = keywords.filter((k) => typeof k === "string")
    const notLower = words.filter((k) => k !== k.toLowerCase())
    if (notLower.length > 0) e(`keywords must be lowercase: ${notLower.join(", ")}`)
    const dupes = words.filter((k, i) => words.indexOf(k) !== i)
    if (dupes.length > 0) e(`duplicate keywords: ${[...new Set(dupes)].join(", ")}`)
    const generic = words.filter((k) => GENERIC_WORDS.has(k))
    if (generic.length > 0) e(`too generic to be keywords: ${generic.join(", ")}`)
    tags.set(name, { name, covers, keywords: words })
  }
  return { file, doc, tags, errors }
}

/**
 * The word and its base forms, so "tokens" finds the keyword "token", "seeded" finds "seed" and "routing"
 * finds "route".
 * @param {string} word
 */
function wordForms(word) {
  const w = word.toLowerCase()
  const forms = [w]
  if (w.length > 3 && w.endsWith("ies")) forms.push(`${w.slice(0, -3)}y`)
  if (w.length > 3 && w.endsWith("es")) forms.push(w.slice(0, -2))
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) forms.push(w.slice(0, -1))
  if (w.length > 4 && w.endsWith("ied")) forms.push(`${w.slice(0, -3)}y`)
  for (const suffix of ["ed", "ing"]) {
    if (w.length <= suffix.length + 2 || !w.endsWith(suffix)) continue
    const stem = w.slice(0, -suffix.length)
    forms.push(stem, `${stem}e`)
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) forms.push(stem.slice(0, -1))
  }
  return forms
}

/** Tags whose name or one of whose keywords is this word or one of its base forms. @param {Vocabulary} vocab @param {string} word */
export function tagsForWord(vocab, word) {
  const forms = wordForms(word)
  return [...vocab.tags.values()]
    .filter((t) => forms.some((f) => t.name === f || t.keywords.includes(f)))
    .map((t) => t.name)
}

/**
 * The words of a search that find no tag, without generic words: candidates for a keyword once the
 * searcher finds the record they meant.
 * @param {Vocabulary} vocab @param {string} text
 */
export function nonKeywords(vocab, text) {
  const words = text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
    .filter((w) => w && !GENERIC_WORDS.has(w) && tagsForWord(vocab, w).length === 0)
  return [...new Set(words)]
}

/** @param {string[]} words */
function assertSpecific(words) {
  const generic = words.filter((k) => GENERIC_WORDS.has(k))
  if (generic.length > 0) throw new CliError(`"${generic[0]}" is too generic to be a keyword`, 1)
}

/** @param {Vocabulary} vocab @param {string} tag */
export function unknownTagMessage(vocab, tag) {
  const candidates = tagsForWord(vocab, tag)
  const hint = candidates.length > 0 ? `; it is a keyword of: ${candidates.join(", ")}` : "; run chochin tags"
  return `unknown tag "${tag}"${hint}`
}

/** @param {Vocabulary} vocab @param {string[]} tags */
export function assertKnownTags(vocab, tags) {
  const unknown = tags.filter((t) => !vocab.tags.has(t))
  if (unknown.length > 0) throw new CliError(unknown.map((t) => unknownTagMessage(vocab, t)).join("\n"), 1)
}

/** @param {AdrRecord} r @returns {string[]} */
export function recordTags(r) {
  return Array.isArray(r.fm.tags) ? r.fm.tags.filter((t) => typeof t === "string") : []
}

/** A keyword matches as a whole word; a hyphen in it also matches a space. @param {string} keyword */
function keywordRe(keyword) {
  const body = keyword
    .split("-")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[-\\s]")
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`)
}

/**
 * Scores every tag by how many of its words (name plus keywords) appear in the record's title and
 * sections. Ties go to the tag with fewer records, since it tells records apart better.
 * @param {Vocabulary} vocab @param {AdrRecord} record @param {AdrRecord[]} records @param {number} [limit]
 */
export function suggestTags(vocab, record, records, limit = 5) {
  const text = [title(record), ...record.sections.map((s) => sectionContent(s.body))].join("\n").toLowerCase()
  const usage = tagUsage(records)
  return [...vocab.tags.values()]
    .map((t) => ({
      tag: t.name,
      matched: [t.name, ...t.keywords].filter((w, i, all) => all.indexOf(w) === i && keywordRe(w).test(text)),
    }))
    .filter((s) => s.matched.length > 0)
    .sort((a, b) => b.matched.length - a.matched.length || (usage.get(a.tag) ?? 0) - (usage.get(b.tag) ?? 0))
    .slice(0, limit)
}

/**
 * The ranking as `set --tags` and `tags suggest` print it: each tag with its matched words, then what it
 * covers, since a word can match a tag whose concern the record doesn't share.
 * @param {Vocabulary} vocab @param {{ tag: string, matched: string[] }[]} suggestions
 */
export function formatSuggestions(vocab, suggestions) {
  if (suggestions.length === 0) return ["No tag matches; add one with chochin tags add."]
  return suggestions.flatMap((s) => [
    `${s.tag}  ${s.matched.length}  ${s.matched.join(", ")}`,
    `    covers: ${vocab.tags.get(s.tag)?.covers ?? ""}`,
  ])
}

/** @param {AdrRecord[]} records */
export function tagUsage(records) {
  /** @type {Map<string, number>} */
  const usage = new Map()
  for (const r of records) for (const t of recordTags(r)) usage.set(t, (usage.get(t) ?? 0) + 1)
  return usage
}

/** @param {string | undefined} list */
export function parseWords(list) {
  return [...new Set((list ?? "").split(",").map((k) => k.trim().toLowerCase()).filter(Boolean))]
}

/** @param {Vocabulary} vocab */
function requireDoc(vocab) {
  if (!vocab.doc || vocab.doc.errors.length > 0) throw new CliError(`${vocab.file} doesn't parse; fix it first`, 1)
  const doc = vocab.doc
  if (doc.contents === null) doc.contents = /** @type {any} */ (doc.createNode({}))
  if (!isMap(doc.contents)) throw new CliError(`${vocab.file} must be a map of tags`, 1)
  return { doc, map: doc.contents }
}

/**
 * Writes every tag's keywords one per line, sorted, so two branches adding keywords to the same tag
 * usually touch different lines and merge cleanly.
 * @param {string} root @param {import("yaml").Document} doc
 */
function saveVocabulary(root, doc) {
  if (isMap(doc.contents)) {
    for (const pair of doc.contents.items) {
      const seq = isMap(pair.value) ? pair.value.get("keywords", true) : null
      if (!isSeq(seq)) continue
      seq.flow = false
      const key = (/** @type {unknown} */ item) => String(isScalar(item) ? item.value : item)
      seq.items.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    }
  }
  writeFileSync(join(root, tagsFile(root)), doc.toString(YAML_STYLE))
}

/** Keeps the file sorted by tag name. @param {import("yaml").Document} doc @param {import("yaml").YAMLMap} map @param {string} name @param {Tag} def */
function insertTag(doc, map, name, def) {
  const node = /** @type {import("yaml").YAMLMap} */ (doc.createNode({ covers: def.covers, keywords: def.keywords }))
  const pair = doc.createPair(name, node)
  const at = map.items.findIndex((p) => String(isScalar(p.key) ? p.key.value : p.key) > name)
  map.items.splice(at < 0 ? map.items.length : at, 0, /** @type {any} */ (pair))
}

/** @param {Vocabulary} vocab @param {string} name @param {string[]} words */
function overlaps(vocab, name, words) {
  /** @type {string[]} */
  const notes = []
  for (const w of [name, ...words]) {
    const others = tagsForWord(vocab, w).filter((t) => t !== name)
    if (others.length > 0) notes.push(`"${w}" is also on: ${others.join(", ")}`)
  }
  return notes
}

/**
 * @param {string} root @param {string} name @param {{ covers?: string, keywords?: string }} opts
 * @returns {string[]} notes about keywords other tags already carry
 */
export function addTag(root, name, opts) {
  if (!SLUG_RE.test(name)) throw new CliError(`"${name}" is not a valid tag (lowercase words joined by -)`, 1)
  const covers = (opts.covers ?? "").trim()
  const keywords = parseWords(opts.keywords)
  if (!covers) throw new CliError("tags add needs --covers", 2)
  if (keywords.length === 0) throw new CliError("tags add needs --keywords", 2)
  assertSpecific(keywords)
  const vocab = loadVocabulary(root)
  if (vocab.tags.has(name)) throw new CliError(`tag ${name} already exists; use tags edit`, 1)
  const { doc, map } = requireDoc(vocab)
  insertTag(doc, map, name, { name, covers, keywords })
  saveVocabulary(root, doc)
  return overlaps(vocab, name, keywords)
}

/**
 * @param {string} root @param {string} name @param {{ covers?: string, add?: string, remove?: string }} opts
 * @returns {string[]} notes about skipped words and keywords other tags already carry
 */
export function editTag(root, name, opts) {
  const requested = parseWords(opts.add)
  const remove = parseWords(opts.remove)
  const covers = opts.covers?.trim()
  if (covers === undefined && requested.length === 0 && remove.length === 0) {
    throw new CliError("tags edit needs --covers, --add or --remove", 2)
  }
  if (covers === "") throw new CliError("--covers can't be empty", 2)
  assertSpecific(requested)
  const vocab = loadVocabulary(root)
  const tag = vocab.tags.get(name)
  if (!tag) throw new CliError(unknownTagMessage(vocab, name), 1)
  const missing = remove.filter((k) => !tag.keywords.includes(k))
  if (missing.length > 0) throw new CliError(`tag ${name} has no keyword(s): ${missing.join(", ")}`, 1)
  const known = requested.filter((k) => tagsForWord(vocab, k).includes(name))
  const add = requested.filter((k) => !known.includes(k))
  const next = [...tag.keywords.filter((k) => !remove.includes(k)), ...add]
  if (next.length === 0) throw new CliError(`tag ${name} would have no keywords left`, 1)

  const { doc, map } = requireDoc(vocab)
  const def = map.get(name, true)
  if (!isMap(def)) throw new CliError(`tag ${name} isn't a map in ${vocab.file}`, 1)
  if (covers !== undefined) {
    const node = def.get("covers", true)
    if (isScalar(node)) node.value = covers
    else def.set("covers", covers)
  }
  const seq = def.get("keywords", true)
  if (isSeq(seq)) {
    seq.items = seq.items.filter((item) => !(isScalar(item) && remove.includes(String(item.value))))
    for (const k of add) seq.add(k)
  } else {
    def.set("keywords", doc.createNode(next))
  }
  saveVocabulary(root, doc)
  return [...known.map((k) => `"${k}" already finds ${name}; not added`), ...overlaps(vocab, name, add)]
}

/**
 * Moves every record from `from` to `into` and folds `from`'s keywords, plus its name, into `into`, so a
 * search by the old name still lands. When `into` doesn't exist yet this is a rename.
 * @param {string} root @param {string} from @param {string} into
 * @returns {{ retagged: number, renamed: boolean }}
 */
export function mergeTag(root, from, into) {
  if (from === into) throw new CliError("a tag can't be merged into itself", 2)
  if (!SLUG_RE.test(into)) throw new CliError(`"${into}" is not a valid tag (lowercase words joined by -)`, 1)
  const vocab = loadVocabulary(root)
  const source = vocab.tags.get(from)
  if (!source) throw new CliError(unknownTagMessage(vocab, from), 1)
  const target = vocab.tags.get(into)
  const records = loadRecords(root).filter((r) => recordTags(r).includes(from))
  const broken = records.filter((r) => !r.doc || r.doc.errors.length > 0)
  if (broken.length > 0) throw new CliError(`fix the frontmatter of ${broken.map((r) => r.file).join(", ")} first`, 1)

  const { doc, map } = requireDoc(vocab)
  const folded = [...(target?.keywords ?? []), ...source.keywords, from].filter(
    (k, i, all) => k !== into && all.indexOf(k) === i,
  )
  map.delete(from)
  if (target) map.delete(into)
  insertTag(doc, map, into, { name: into, covers: target?.covers ?? source.covers, keywords: folded })

  for (const r of records) {
    const rdoc = /** @type {import("yaml").Document} */ (r.doc)
    const seq = rdoc.get("tags", true)
    if (!isSeq(seq)) continue
    const hasInto = seq.items.some((item) => isScalar(item) && item.value === into)
    seq.items = seq.items.flatMap((item) => {
      if (!(isScalar(item) && item.value === from)) return [item]
      if (hasInto) return []
      item.value = into
      return [item]
    })
    writeFrontmatter(root, r)
  }
  saveVocabulary(root, doc)
  return { retagged: records.length, renamed: !target }
}

/** @param {string} root @param {string} name */
export function removeTag(root, name) {
  const vocab = loadVocabulary(root)
  if (!vocab.tags.has(name)) throw new CliError(unknownTagMessage(vocab, name), 1)
  const users = loadRecords(root).filter((r) => recordTags(r).includes(name))
  if (users.length > 0) {
    throw new CliError(`tag ${name} is used by ${users.map((r) => r.slug).join(", ")}; use tags merge instead`, 1)
  }
  const { doc, map } = requireDoc(vocab)
  map.delete(name)
  saveVocabulary(root, doc)
}
