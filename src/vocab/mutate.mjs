// @ts-check
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { isMap, isScalar, isSeq } from "yaml"
import { tagsFile } from "../core/config.mjs"
import { CliError } from "../core/errors.mjs"
import { YAML_STYLE, loadRecords, writeFrontmatter } from "../records/model.mjs"
import { GENERIC_WORDS, SLUG_RE } from "./stem.mjs"
import { loadVocabulary, parseWords, recordTags, tagsForWord, unknownTagMessage } from "./vocabulary.mjs"

/** @typedef {import("./vocabulary.mjs").Tag} Tag */
/** @typedef {import("./vocabulary.mjs").Vocabulary} Vocabulary */

/** @param {string[]} words */
function assertSpecific(words) {
  const generic = words.filter((k) => GENERIC_WORDS.has(k))
  if (generic.length > 0) throw new CliError(`"${generic[0]}" is too generic to be a keyword`, 1)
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
 * Writes every tag's keywords one per line, sorted, so parallel branches merge cleanly.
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
  const dest = join(root, tagsFile(root))
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, doc.toString(YAML_STYLE))
}

/** Keeps the vocabulary sorted by tag name. @param {import("yaml").Document} doc @param {import("yaml").YAMLMap} map @param {string} name @param {Tag} def */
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
 * @returns {string[]} notes about keywords already present on other tags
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
 * @returns {string[]} notes about skipped words and overlapping keywords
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
 * Retags every record from `from` to `into` and folds `from`'s keywords + name into `into`.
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
