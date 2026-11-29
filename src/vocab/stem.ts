import { escapeRegExp } from "../core/regex.ts"

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Words too generic to identify a concern in search or tag keywords. */
export const GENERIC_WORDS: ReadonlySet<string> = new Set(
  (
    "a an and are as at be by can could do does for from get has have how i if in into is it its my need of on or our " +
    "should so that the their they this to via want we what when where which why with without you " +
    "change changes code fix handle make new support thing things use using way work"
  ).split(" "),
)

/**
 * Returns `word` plus its base inflected forms (`tokens` -> `token`, `retries` -> `retry`,
 * `seeded` -> `seed`, `caching` -> `cache`, `running` -> `run`).
 */
export function wordForms(word: string): string[] {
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

/**
 * Splits a search query into lowercased, punctuation-trimmed tokens (preserving internal hyphens like `api-design`).
 */
export function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
    .filter(Boolean)
}

/**
 * Extracts a set of whole-word stems from prose or identifiers (splitting camelCase so `withSession`
 * matches both `withsession` and `session`, while avoiding false substring hits like `log` in `dialog`).
 */
export function buildStemSet(text: string): Set<string> {
  const stems = new Set<string>()
  const rawWords = text.split(/[^A-Za-z0-9]+/).filter(Boolean)
  for (const raw of rawWords) {
    for (const f of wordForms(raw.toLowerCase())) stems.add(f)
    const split = raw.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    if (split !== raw) {
      for (const part of split.split(" ")) {
        if (part) for (const f of wordForms(part.toLowerCase())) stems.add(f)
      }
    }
  }
  return stems
}

/**
 * Checks whether a single word or hyphenated phrase matches `lowerText` / `stems` using whole-word stemmed matching.
 * Hyphenated phrases (e.g. `api-design`) match across hyphens or spaces with stemming on the last word.
 */
export function matchesTerm(lowerText: string, stems: ReadonlySet<string>, term: string): boolean {
  const clean = term.toLowerCase()
  if (!clean) return false
  if (!clean.includes("-")) {
    return wordForms(clean).some((f) => stems.has(f))
  }
  const parts = clean.split("-").filter(Boolean)
  if (parts.length === 0) return false
  const head = parts.slice(0, -1).map(escapeRegExp)
  const lastForms = [...new Set(wordForms(parts[parts.length - 1]))].map(escapeRegExp)
  const tail = lastForms.length === 1 ? lastForms[0] : `(?:${lastForms.join("|")})`
  const pattern = [...head, `${tail}(?:s|es|ed|ing)?`].join("[-\\s]+")
  return new RegExp(`(?<![a-z0-9])${pattern}(?![a-z0-9])`).test(lowerText)
}
