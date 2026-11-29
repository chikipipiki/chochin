import { CliError } from "../core/errors.ts"
import { GENERIC_WORDS, buildStemSet, matchesTerm, tokenizeQuery } from "../vocab/stem.ts"
import type { Vocabulary } from "../vocab/vocabulary.ts"
import { STATUSES, isRecordStatus, sectionContent, type AdrRecord, type RecordStatus } from "./record.ts"

export const DEFAULT_STATUSES: readonly RecordStatus[] = ["accepted", "undecided"]
export const STALE_STATUSES: readonly RecordStatus[] = ["superseded", "deprecated"]

const PRIMARY_SECTIONS = ["Decision", "Context", "Reuse"] as const

export interface RecordFilter {
  tags?: string[]
  status?: string
}

export interface SearchMatch {
  record: AdrRecord
  score: number
  viaTags: string[]
}

function parseStatusFilter(value: string | undefined): readonly RecordStatus[] {
  if (value === undefined) return DEFAULT_STATUSES
  if (value === "all") return STATUSES
  const list = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const valid = list.filter(isRecordStatus)
  if (valid.length !== list.length || list.length === 0) {
    throw new CliError(`--status must be "all" or a comma list of: ${STATUSES.join(", ")}`, 2)
  }
  return valid
}

function filterRecords(records: readonly AdrRecord[], filter: RecordFilter): AdrRecord[] {
  const statuses: readonly string[] = parseStatusFilter(filter.status)
  const tags = filter.tags ?? []
  return records.filter((r) => {
    if (!statuses.includes(r.status)) return false
    if (tags.length === 0) return true
    return tags.some((t) => r.tags.includes(t))
  })
}

export function newestFirst(a: AdrRecord, b: AdrRecord): number {
  return b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug)
}

export function list(records: readonly AdrRecord[], filter: RecordFilter): AdrRecord[] {
  return filterRecords(records, filter).sort(newestFirst)
}

/**
 * Ranks records against `text` using punctuation-stripped, stopword-filtered, whole-word stemmed matching:
 * - +3 for a slug or title match
 * - +2 for a Decision, Context, or Reuse match — or, failing that, a tag name/keyword match
 * - +1 for a match in any remaining section
 */
export function search(
  records: readonly AdrRecord[],
  text: string,
  filter: RecordFilter,
  vocab: Vocabulary,
): SearchMatch[] {
  const terms = tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w))
  if (terms.length === 0) return []

  const scored: SearchMatch[] = []
  for (const r of filterRecords(records, filter)) {
    const headRaw = `${r.slug} ${r.title}`
    const headLower = headRaw.toLowerCase()
    const headStems = buildStemSet(headRaw)

    const primaryRaw = PRIMARY_SECTIONS.map((n) => sectionContent(r.section(n)?.body ?? "")).join("\n")
    const primaryLower = primaryRaw.toLowerCase()
    const primaryStems = buildStemSet(primaryRaw)

    const restRaw = r.sections
      .filter((s) => !(PRIMARY_SECTIONS as readonly string[]).includes(s.name))
      .map((s) => sectionContent(s.body))
      .join("\n")
    const restLower = restRaw.toLowerCase()
    const restStems = buildStemSet(restRaw)

    const own = r.tags
    let score = 0
    const viaTags: string[] = []

    for (const term of terms) {
      if (matchesTerm(headLower, headStems, term)) score += 3
      if (matchesTerm(restLower, restStems, term)) score += 1
      if (matchesTerm(primaryLower, primaryStems, term)) {
        score += 2
        continue
      }
      const via = vocab.tagsForWord(term).filter((t) => own.includes(t))
      if (via.length === 0) continue
      score += 2
      for (const t of via) if (!viaTags.includes(t)) viaTags.push(t)
    }

    if (score > 0) scored.push({ record: r, score, viaTags })
  }
  return scored.sort((a, b) => b.score - a.score || newestFirst(a.record, b.record))
}
