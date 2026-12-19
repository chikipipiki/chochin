import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { Document, isMap, isScalar, isSeq, type YAMLMap } from "yaml"
import { tagsFile } from "../core/config.ts"
import { CliError } from "../core/errors.ts"
import { YAML_STYLE, parseYaml } from "../core/fs.ts"
import { GENERIC_WORDS, SLUG_RE, buildStemSet, matchesTerm, tokenizeQuery, wordForms } from "./stem.ts"

export interface Tag {
  readonly name: string
  readonly covers: string
  readonly keywords: string[]
}

export interface TagSuggestion {
  readonly tag: string
  readonly matched: string[]
}

export interface TaggedItem {
  readonly tags: readonly string[]
}

export interface ProseItem {
  readonly prose: string
}

export interface AddTagOptions {
  covers?: string
  keywords?: string
}

export interface EditTagOptions {
  covers?: string
  add?: string
  remove?: string
}

const TAG_KEYS = ["covers", "keywords"] as const

function parseWords(list: string | undefined): string[] {
  return [
    ...new Set(
      (list ?? "")
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]
}

export function tagUsage(items: readonly TaggedItem[]): Map<string, number> {
  const usage = new Map<string, number>()
  for (const r of items) {
    for (const t of r.tags) usage.set(t, (usage.get(t) ?? 0) + 1)
  }
  return usage
}

function assertSpecific(words: readonly string[]): void {
  const generic = words.filter((k) => GENERIC_WORDS.has(k))
  if (generic.length > 0) throw new CliError(`"${generic[0]}" is too generic to be a keyword`, 1)
}

/** Keeps the vocabulary sorted by tag name. */
function insertTag(doc: Document, map: YAMLMap<unknown, unknown>, name: string, def: Tag): void {
  const node = doc.createNode({ covers: def.covers, keywords: def.keywords })
  const pair = doc.createPair(name, node)
  const at = map.items.findIndex((p) => String(isScalar(p.key) ? p.key.value : p.key) > name)
  map.items.splice(at < 0 ? map.items.length : at, 0, pair)
}

export class Vocabulary {
  readonly root: string
  readonly file: string
  private doc: Document | null
  readonly tags: Map<string, Tag>
  readonly errors: string[]

  constructor(root: string, file: string, doc: Document | null, tags: Map<string, Tag>, errors: string[]) {
    this.root = root
    this.file = file
    this.doc = doc
    this.tags = tags
    this.errors = errors
  }

  /**
   * Loads and validates the tag vocabulary (`tags.yaml` / `tags.yml`).
   * Collects schema problems rather than throwing so `lint` can report all of them.
   */
  static load(root: string): Vocabulary {
    const file = tagsFile(root)
    const path = join(root, file)
    if (!existsSync(path)) {
      return new Vocabulary(root, file, null, new Map(), [`${file} is missing`])
    }
    const { doc, data: raw } = parseYaml(readFileSync(path, "utf8"))
    if (doc.errors.length > 0) {
      return new Vocabulary(
        root,
        file,
        doc,
        new Map(),
        doc.errors.map((e) => `${file}: ${e.message.split("\n")[0]}`),
      )
    }
    const tags = new Map<string, Tag>()
    const errors: string[] = []
    if (raw === null || raw === undefined) return new Vocabulary(root, file, doc, tags, errors)
    if (typeof raw !== "object" || Array.isArray(raw)) {
      return new Vocabulary(root, file, doc, tags, [`${file} must map each tag to { covers, keywords }`])
    }
    for (const [name, def] of Object.entries(raw as Record<string, unknown>)) {
      const e = (m: string): void => {
        errors.push(`tag ${name}: ${m}`)
      }
      if (!SLUG_RE.test(name)) e("name must be lowercase words joined by -")
      if (!def || typeof def !== "object" || Array.isArray(def)) {
        e("must be a map with covers and keywords")
        continue
      }
      const obj = def as Record<string, unknown>
      for (const key of Object.keys(obj)) {
        if (!(TAG_KEYS as readonly string[]).includes(key)) e(`unknown key "${key}"`)
      }
      const covers = typeof obj.covers === "string" ? obj.covers.trim() : ""
      if (!covers) e("covers must say what the tag covers")
      const keywords = Array.isArray(obj.keywords) ? obj.keywords : []
      if (keywords.length === 0 || !keywords.every((k): k is string => typeof k === "string" && k.trim() !== "")) {
        e("keywords must be a non-empty list of words")
      }
      const words = keywords.filter((k): k is string => typeof k === "string")
      const notLower = words.filter((k) => k !== k.toLowerCase())
      if (notLower.length > 0) e(`keywords must be lowercase: ${notLower.join(", ")}`)
      const dupes = words.filter((k, i) => words.indexOf(k) !== i)
      if (dupes.length > 0) e(`duplicate keywords: ${[...new Set(dupes)].join(", ")}`)
      const generic = words.filter((k) => GENERIC_WORDS.has(k))
      if (generic.length > 0) e(`too generic to be keywords: ${generic.join(", ")}`)
      tags.set(name, { name, covers, keywords: words })
    }
    return new Vocabulary(root, file, doc, tags, errors)
  }

  has(tag: string): boolean {
    return this.tags.has(tag)
  }

  /** Tags whose name or keywords match `word` or one of its stemmed base forms. */
  tagsForWord(word: string): string[] {
    const forms = wordForms(word)
    return [...this.tags.values()]
      .filter((t) => {
        const nameForms = wordForms(t.name)
        return forms.some(
          (f) => nameForms.includes(f) || t.keywords.some((k) => wordForms(k).includes(f)),
        )
      })
      .map((t) => t.name)
  }

  /** Search terms that find no tag and are not generic words: candidates for future keyword additions. */
  nonKeywords(text: string): string[] {
    const words = tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w) && this.tagsForWord(w).length === 0)
    return [...new Set(words)]
  }

  unknownTagMessage(tag: string): string {
    if (this.tags.size === 0) {
      return `unknown tag "${tag}"; the vocabulary has no tags yet: add one with chochin tags add <name> --covers "<text>" --keywords a,b`
    }
    const candidates = this.tagsForWord(tag)
    const hint = candidates.length > 0 ? `; it is a keyword of: ${candidates.join(", ")}` : "; run chochin tags"
    return `unknown tag "${tag}"${hint}`
  }

  assertKnown(tags: readonly string[]): void {
    const unknown = tags.filter((t) => !this.tags.has(t))
    if (unknown.length > 0) {
      throw new CliError(unknown.map((t) => this.unknownTagMessage(t)).join("\n"), 1)
    }
  }

  /**
   * Ranks tags by how many of their words (name + keywords) match the item's prose
   * using the same whole-word stemming as `search`. Ties favor rarer tags.
   */
  suggest(item: ProseItem, items: readonly TaggedItem[], limit = 5): TagSuggestion[] {
    const raw = item.prose
    const lower = raw.toLowerCase()
    const stems = buildStemSet(raw)
    const usage = tagUsage(items)
    return [...this.tags.values()]
      .map((t) => {
        const nameCoveredByKeyword = t.keywords.some((k) => {
          const kf = wordForms(k)
          return wordForms(t.name).some((nf) => kf.includes(nf))
        })
        const candidates = nameCoveredByKeyword ? t.keywords : [t.name, ...t.keywords]
        return {
          tag: t.name,
          matched: candidates.filter((w, i, all) => all.indexOf(w) === i && matchesTerm(lower, stems, w)),
        }
      })
      .filter((s) => s.matched.length > 0)
      .sort((a, b) => b.matched.length - a.matched.length || (usage.get(a.tag) ?? 0) - (usage.get(b.tag) ?? 0))
      .slice(0, limit)
  }

  /** Formats tag suggestions with their matched words and `covers` descriptions. */
  formatSuggestions(suggestions: readonly TagSuggestion[]): string[] {
    if (suggestions.length === 0) return ["No tag matches; add one with chochin tags add."]
    return suggestions.flatMap((s) => [
      `${s.tag}  ${s.matched.length}  ${s.matched.join(", ")}`,
      `    covers: ${this.tags.get(s.tag)?.covers ?? ""}`,
    ])
  }

  /** The vocabulary's YAML to change: a missing file starts empty (saving creates it); one that doesn't parse errors. */
  private requireDoc(): { doc: Document; map: YAMLMap<unknown, unknown> } {
    if (!this.doc && !existsSync(join(this.root, this.file))) this.doc = new Document({})
    if (!this.doc || this.doc.errors.length > 0) {
      throw new CliError(`${this.file} doesn't parse; fix it first`, 1)
    }
    const doc = this.doc
    if (doc.contents === null) doc.contents = doc.createNode({})
    if (!isMap(doc.contents)) throw new CliError(`${this.file} must be a map of tags`, 1)
    return { doc, map: doc.contents }
  }

  /** Writes every tag's keywords one per line, sorted, so parallel branches merge cleanly. */
  private save(doc: Document): void {
    if (isMap(doc.contents)) {
      for (const pair of doc.contents.items) {
        const seq = isMap(pair.value) ? pair.value.get("keywords", true) : null
        if (!isSeq(seq)) continue
        seq.flow = false
        const key = (item: unknown): string => String(isScalar(item) ? item.value : item)
        seq.items.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
      }
    }
    const dest = join(this.root, tagsFile(this.root))
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, doc.toString(YAML_STYLE))
  }

  private overlaps(name: string, words: readonly string[]): string[] {
    const notes: string[] = []
    for (const w of [name, ...words]) {
      const others = this.tagsForWord(w).filter((t) => t !== name)
      if (others.length > 0) notes.push(`"${w}" is also on: ${others.join(", ")}`)
    }
    return notes
  }

  /** Adds a tag to the vocabulary. Returns notes about keywords already present on other tags. */
  add(name: string, opts: AddTagOptions): string[] {
    if (!SLUG_RE.test(name)) throw new CliError(`"${name}" is not a valid tag (lowercase words joined by -)`, 1)
    const covers = (opts.covers ?? "").trim()
    const keywords = parseWords(opts.keywords)
    if (!covers) throw new CliError("tags add needs --covers", 2)
    if (keywords.length === 0) throw new CliError("tags add needs --keywords", 2)
    assertSpecific(keywords)
    if (this.tags.has(name)) throw new CliError(`tag ${name} already exists; use tags edit`, 1)
    const { doc, map } = this.requireDoc()
    const tag: Tag = { name, covers, keywords }
    insertTag(doc, map, name, tag)
    this.save(doc)
    const notes = this.overlaps(name, keywords)
    this.tags.set(name, tag)
    return notes
  }

  /** Edits an existing tag's `covers` or keywords. Returns notes about skipped words and overlapping keywords. */
  edit(name: string, opts: EditTagOptions): string[] {
    const requested = parseWords(opts.add)
    const remove = parseWords(opts.remove)
    const covers = opts.covers?.trim()
    if (covers === undefined && requested.length === 0 && remove.length === 0) {
      throw new CliError("tags edit needs --covers, --add or --remove", 2)
    }
    if (covers === "") throw new CliError("--covers can't be empty", 2)
    assertSpecific(requested)
    const tag = this.tags.get(name)
    if (!tag) throw new CliError(this.unknownTagMessage(name), 1)
    const missing = remove.filter((k) => !tag.keywords.includes(k))
    if (missing.length > 0) throw new CliError(`tag ${name} has no keyword(s): ${missing.join(", ")}`, 1)
    const known = requested.filter((k) => this.tagsForWord(k).includes(name))
    const add = requested.filter((k) => !known.includes(k))
    const next = [...tag.keywords.filter((k) => !remove.includes(k)), ...add]
    if (next.length === 0) throw new CliError(`tag ${name} would have no keywords left`, 1)

    const { doc, map } = this.requireDoc()
    const def = map.get(name, true)
    if (!isMap(def)) throw new CliError(`tag ${name} isn't a map in ${this.file}`, 1)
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
    this.save(doc)
    const notes = [...known.map((k) => `"${k}" already finds ${name}; not added`), ...this.overlaps(name, add)]
    this.tags.set(name, { name, covers: covers ?? tag.covers, keywords: next })
    return notes
  }

  /** Verifies the vocabulary file parsed cleanly and is writable before cross-aggregate edits. */
  assertWritable(): void {
    this.requireDoc()
  }

  /** Validates and computes folded keywords for merging `from` into `into` without mutating state. */
  planMerge(from: string, into: string): { source: Tag; target: Tag | undefined; folded: string[] } {
    if (from === into) throw new CliError("a tag can't be merged into itself", 2)
    if (!SLUG_RE.test(into)) throw new CliError(`"${into}" is not a valid tag (lowercase words joined by -)`, 1)
    const source = this.tags.get(from)
    if (!source) throw new CliError(this.unknownTagMessage(from), 1)
    const target = this.tags.get(into)
    const folded = [
      ...(target?.keywords ?? []),
      ...source.keywords,
      ...(GENERIC_WORDS.has(from) ? [] : [from]),
    ].filter((k, i, all) => k !== into && all.indexOf(k) === i)
    if (folded.length === 0) {
      throw new CliError(
        `merging "${from}" into "${into}" would leave "${into}" with no keywords; add another keyword to "${from}" first`,
        1,
      )
    }
    return { source, target, folded }
  }

  /** Folds `from`'s keywords and name into `into` in `tags.yaml` (renaming when `into` is new). */
  mergeEntry(from: string, into: string): { renamed: boolean } {
    const { source, target, folded } = this.planMerge(from, into)
    const { doc, map } = this.requireDoc()
    const merged: Tag = { name: into, covers: target?.covers ?? source.covers, keywords: folded }
    map.delete(from)
    if (target) map.delete(into)
    insertTag(doc, map, into, merged)
    this.save(doc)
    this.tags.delete(from)
    this.tags.set(into, merged)
    return { renamed: !target }
  }

  /** Deletes `name` from `tags.yaml` (callers must verify no record still references it). */
  removeEntry(name: string): void {
    if (!this.tags.has(name)) throw new CliError(this.unknownTagMessage(name), 1)
    const { doc, map } = this.requireDoc()
    map.delete(name)
    this.save(doc)
    this.tags.delete(name)
  }
}
