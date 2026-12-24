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
  /** The sum over query words of the word's field points times its rarity, `ln(1 + N / df)`. */
  score: number
  /** `score` as a fraction of what a record matching every query word in every field would score. */
  share: number
  viaTags: string[]
}

/** A search's words: the query lowercased, punctuation-trimmed, generic words dropped, each once. */
function queryTerms(text: string): string[] {
  return [...new Set(tokenizeQuery(text).filter((w) => !GENERIC_WORDS.has(w)))]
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

/** Field points of one query word for one record: +3 slug/title, +2 Decision/Context/Reuse or failing that an own tag, +1 other sections. */
const FULL_POINTS = 6

/** Rounds a score so sums equal in exact arithmetic but apart by floating-point error (`3·ln 4`, `6·ln 2`) tie. */
const rounded = (n: number): number => Math.round(n * 1e9) / 1e9

/**
 * Ranks records against `text` using punctuation-stripped, stopword-filtered, whole-word stemmed matching. Each query
 * word earns field points per record:
 * - +3 for a slug or title match
 * - +2 for a Decision, Context, or Reuse match — or, failing that, a tag name/keyword match on one of its own tags
 * - +1 for a match in any remaining section
 * and weighs its rarity, `ln(1 + N / df)`: N records searched (after the filter), df of them matched by the word in
 * any field or through an own tag, so a word in every record weighs least (ln 2), never 0. An unmatched query word
 * (`df = 0`) contributes the same ceiling weight as a word in one record (`ln(1 + N)`) so `share` reflects unmatched
 * words. A record's score is the sum of points times weight over the query words; records matching any word are
 * returned, by score, then newest first.
 */
export function search(
  records: readonly AdrRecord[],
  text: string,
  filter: RecordFilter,
  vocab: Vocabulary,
): SearchMatch[] {
  const terms = queryTerms(text)
  if (terms.length === 0) return []

  const searched = filterRecords(records, filter)
  const tagsFor = new Map(terms.map((t) => [t, vocab.tagsForWord(t)]))
  const hits: { record: AdrRecord; points: number[]; viaTags: string[] }[] = []
  for (const r of searched) {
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

    const viaTags: string[] = []
    const points = terms.map((term) => {
      let p = 0
      if (matchesTerm(headLower, headStems, term)) p += 3
      if (matchesTerm(restLower, restStems, term)) p += 1
      if (matchesTerm(primaryLower, primaryStems, term)) {
        p += 2
      } else {
        const via = (tagsFor.get(term) ?? []).filter((t) => r.tags.includes(t))
        if (via.length > 0) {
          p += 2
          for (const t of via) if (!viaTags.includes(t)) viaTags.push(t)
        }
      }
      return p
    })
    if (points.some((p) => p > 0)) hits.push({ record: r, points, viaTags })
  }

  const weights = terms.map((_, i) => {
    const df = hits.filter((h) => h.points[i] > 0).length
    return Math.log(1 + searched.length / (df || 1))
  })
  const ceiling = weights.reduce((sum, w) => sum + FULL_POINTS * w, 0)
  return hits
    .map(({ record, points, viaTags }) => {
      const score = rounded(points.reduce((sum, p, i) => sum + p * weights[i], 0))
      return { record, score, share: ceiling > 0 ? score / ceiling : 0, viaTags }
    })
    .sort((a, b) => b.score - a.score || newestFirst(a.record, b.record))
}
