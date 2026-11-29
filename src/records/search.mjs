// @ts-check
import { CliError } from "../core/errors.mjs"
import { GENERIC_WORDS, buildStemSet, matchesTerm, tokenizeQuery } from "../vocab/stem.mjs"
import { recordTags, tagsForWord } from "../vocab/vocabulary.mjs"
import { STATUSES, date, section, sectionContent, status, title } from "./model.mjs"

/** @typedef {import("./model.mjs").AdrRecord} AdrRecord */

export const DEFAULT_STATUSES = ["accepted", "undecided"]
export const STALE_STATUSES = ["superseded", "deprecated"]

const PRIMARY_SECTIONS = ["Decision", "Context", "Reuse"]

/** @param {string | undefined} value */
export function parseStatusFilter(value) {
  if (value === undefined) return DEFAULT_STATUSES
  if (value === "all") return STATUSES
  const list = value.split(",").map((s) => s.trim()).filter(Boolean)
  const unknown = list.filter((s) => !STATUSES.includes(s))
  if (unknown.length > 0 || list.length === 0) {
    throw new CliError(`--status must be "all" or a comma list of: ${STATUSES.join(", ")}`, 2)
  }
  return list
}

/** @param {AdrRecord[]} records @param {{ tags?: string[], status?: string }} filter */
export function filterRecords(records, filter) {
  const statuses = parseStatusFilter(filter.status)
  const tags = filter.tags ?? []
  return records.filter((r) => {
    if (!statuses.includes(status(r))) return false
    if (tags.length === 0) return true
    return tags.some((t) => recordTags(r).includes(t))
  })
}

/** @param {AdrRecord} a @param {AdrRecord} b */
export function newestFirst(a, b) {
  return date(b).localeCompare(date(a)) || a.slug.localeCompare(b.slug)
}

/** @param {AdrRecord[]} records @param {{ tags?: string[], status?: string }} filter */
export function list(records, filter) {
  return filterRecords(records, filter).sort(newestFirst)
}

/**
 * Ranks records against `text` using punctuation-stripped, stopword-filtered, whole-word stemmed matching:
 * - +3 for a slug or title match
 * - +2 for a Decision, Context, or Reuse match — or, failing that, a tag name/keyword match
 * - +1 for a match in any remaining section
 *
 * @param {AdrRecord[]} records @param {string} text @param {{ tags?: string[], status?: string }} filter
 * @param {import("../vocab/vocabulary.mjs").Vocabulary} vocab
 * @returns {{ record: AdrRecord, score: number, viaTags: string[] }[]}
 */
export function search(records, text, filter, vocab) {
  const terms = tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w))
  if (terms.length === 0) return []

  /** @type {{ record: AdrRecord, score: number, viaTags: string[] }[]} */
  const scored = []
  for (const r of filterRecords(records, filter)) {
    const headRaw = `${r.slug} ${title(r)}`
    const headLower = headRaw.toLowerCase()
    const headStems = buildStemSet(headRaw)

    const primaryRaw = PRIMARY_SECTIONS.map((n) => sectionContent(section(r, n)?.body ?? "")).join("\n")
    const primaryLower = primaryRaw.toLowerCase()
    const primaryStems = buildStemSet(primaryRaw)

    const restRaw = r.sections
      .filter((s) => !PRIMARY_SECTIONS.includes(s.name))
      .map((s) => sectionContent(s.body))
      .join("\n")
    const restLower = restRaw.toLowerCase()
    const restStems = buildStemSet(restRaw)

    const own = recordTags(r)
    let score = 0
    /** @type {string[]} */
    const viaTags = []

    for (const term of terms) {
      if (matchesTerm(headLower, headStems, term)) score += 3
      if (matchesTerm(restLower, restStems, term)) score += 1
      if (matchesTerm(primaryLower, primaryStems, term)) {
        score += 2
        continue
      }
      const via = tagsForWord(vocab, term).filter((t) => own.includes(t))
      if (via.length === 0) continue
      score += 2
      for (const t of via) if (!viaTags.includes(t)) viaTags.push(t)
    }

    if (score > 0) scored.push({ record: r, score, viaTags })
  }
  return scored.sort((a, b) => b.score - a.score || newestFirst(a.record, b.record))
}
