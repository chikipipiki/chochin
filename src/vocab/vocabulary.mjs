// @ts-check
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { parseDocument } from "yaml"
import { tagsFile } from "../core/config.mjs"
import { CliError } from "../core/errors.mjs"
import { sectionContent, title } from "../records/model.mjs"
import { GENERIC_WORDS, SLUG_RE, buildStemSet, matchesTerm, tokenizeQuery, wordForms } from "./stem.mjs"

/** @typedef {import("../records/model.mjs").AdrRecord} AdrRecord */
/** @typedef {{ name: string, covers: string, keywords: string[] }} Tag */
/** @typedef {{ file: string, doc: import("yaml").Document | null, tags: Map<string, Tag>, errors: string[] }} Vocabulary */

const TAG_KEYS = ["covers", "keywords"]

/**
 * Loads and validates the tag vocabulary (`tags.yaml` / `tags.yml`).
 * Collects schema problems rather than throwing so `lint` can report all of them.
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
 * Tags whose name or keywords match `word` or one of its stemmed base forms.
 * @param {Vocabulary} vocab @param {string} word
 */
export function tagsForWord(vocab, word) {
  const forms = wordForms(word)
  return [...vocab.tags.values()]
    .filter((t) => forms.some((f) => t.name === f || t.keywords.some((k) => k === f || wordForms(k).includes(f))))
    .map((t) => t.name)
}

/**
 * Search terms that find no tag and are not generic words: candidates for future keyword additions.
 * @param {Vocabulary} vocab @param {string} text
 */
export function nonKeywords(vocab, text) {
  const words = tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w) && tagsForWord(vocab, w).length === 0)
  return [...new Set(words)]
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

/** @param {AdrRecord[]} records */
export function tagUsage(records) {
  /** @type {Map<string, number>} */
  const usage = new Map()
  for (const r of records) for (const t of recordTags(r)) usage.set(t, (usage.get(t) ?? 0) + 1)
  return usage
}

/**
 * Ranks tags by how many of their words (name + keywords) match the record's title and sections
 * using the same whole-word stemming as `search`. Ties favor rarer tags.
 * @param {Vocabulary} vocab @param {AdrRecord} record @param {AdrRecord[]} records @param {number} [limit]
 */
export function suggestTags(vocab, record, records, limit = 5) {
  const raw = [title(record), ...record.sections.map((s) => sectionContent(s.body))].join("\n")
  const lower = raw.toLowerCase()
  const stems = buildStemSet(raw)
  const usage = tagUsage(records)
  return [...vocab.tags.values()]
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

/**
 * Formats tag suggestions with their matched words and `covers` descriptions.
 * @param {Vocabulary} vocab @param {{ tag: string, matched: string[] }[]} suggestions
 */
export function formatSuggestions(vocab, suggestions) {
  if (suggestions.length === 0) return ["No tag matches; add one with chochin tags add."]
  return suggestions.flatMap((s) => [
    `${s.tag}  ${s.matched.length}  ${s.matched.join(", ")}`,
    `    covers: ${vocab.tags.get(s.tag)?.covers ?? ""}`,
  ])
}

/** @param {string | undefined} list */
export function parseWords(list) {
  return [...new Set((list ?? "").split(",").map((k) => k.trim().toLowerCase()).filter(Boolean))]
}
