// @ts-check
import { readFileSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { filesAt, listFiles, mergeBase, showAt } from "./repo.mjs"
import {
  FRONTMATTER_KEYS,
  SLUG_RE,
  STATUSES,
  loadRecords,
  parseRecord,
  recordDir,
  section,
  sectionContent,
  status,
} from "./load.mjs"
import { CONFIG_FILE, readConfig } from "./config.mjs"
import { scanMarkers } from "./markers.mjs"
import { loadVocabulary, recordTags, tagUsage, unknownTagMessage } from "./tags.mjs"

/** @typedef {import("./load.mjs").AdrRecord} AdrRecord */
/** @typedef {{ where: string, message: string }} Finding */

const EXEMPLAR_KEYS = ["path", "symbol"]
const MAX_EXEMPLARS = 3
export const MAX_TAGS = 3

const ACCEPTED_SECTIONS = ["Context", "Decision", "Why", "Consequences", "Reuse"]
const UNDECIDED_SECTIONS = ["Context", "Options", "Current state"]

/** @param {AdrRecord} r @returns {string[][]} */
function requiredSectionSets(r) {
  const s = status(r)
  if (s === "undecided") return [UNDECIDED_SECTIONS]
  // A question that was dropped before it was decided is deprecated with its undecided sections.
  if (s === "deprecated") return [ACCEPTED_SECTIONS, UNDECIDED_SECTIONS]
  return [ACCEPTED_SECTIONS]
}

/** @param {unknown} v @returns {v is string[]} */
const isStringList = (v) => Array.isArray(v) && v.every((x) => typeof x === "string")

/** @param {string} v */
function isIsoDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
}

/** @param {string} s */
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** @param {string} text @param {string} symbol */
function hasWholeWord(text, symbol) {
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRe(symbol)}(?![A-Za-z0-9_])`).test(text)
}

/** @param {AdrRecord} r @param {(m: string) => void} error */
function lintFrontmatter(r, error) {
  if (r.frontmatterRaw === null || !r.doc) {
    error("missing frontmatter (--- … --- at the top of the file)")
    return false
  }
  if (r.doc.errors.length > 0) {
    for (const e of r.doc.errors) error(`frontmatter: ${e.message.split("\n")[0]}`)
    return false
  }
  const fm = r.doc.toJS()
  if (!fm || typeof fm !== "object" || Array.isArray(fm)) {
    error("frontmatter must be a YAML mapping")
    return false
  }
  for (const key of Object.keys(fm)) {
    if (!FRONTMATTER_KEYS.includes(key)) error(`unknown frontmatter key "${key}"`)
  }
  if (!STATUSES.includes(fm.status)) error(`status must be one of: ${STATUSES.join(", ")}`)
  if (typeof fm.date !== "string" || !isIsoDate(fm.date)) error("date must be an ISO date (YYYY-MM-DD)")
  if (!isStringList(fm.tags)) error("tags must be a list")
  for (const key of ["scope", "supersedes"]) {
    if (key in fm && !isStringList(fm[key])) error(`${key} must be a list of strings`)
  }
  if ("exemplars" in fm && !Array.isArray(fm.exemplars)) error("exemplars must be a list")
  if ("superseded-by" in fm && fm["superseded-by"] !== null && typeof fm["superseded-by"] !== "string") {
    error("superseded-by must be a slug or null")
  }
  return true
}

/** @param {AdrRecord} r @param {(m: string) => void} error */
function lintSections(r, error) {
  if (r.titles.length !== 1) error(`expected exactly one "# Title" line, found ${r.titles.length}`)
  const names = r.sections.map((s) => s.name)
  const sets = requiredSectionSets(r)
  const fits = sets.find((req) => req.every((n, i) => names[i] === n))
  if (fits) {
    for (const n of fits) {
      const s = section(r, n)
      if (s && sectionContent(s.body) === "") error(`## ${n} is empty`)
    }
    return
  }
  const req = sets.find((set) => set.every((n) => names.includes(n))) ?? sets[0]
  const missing = req.filter((n) => !names.includes(n))
  if (missing.length > 0) error(`missing section(s): ${missing.map((n) => `## ${n}`).join(", ")}`)
  else error(`sections out of order; the first ones must be: ${req.join(", ")}`)
}

/** @param {AdrRecord} r @param {Map<string, AdrRecord>} bySlug @param {(m: string) => void} error */
function lintLinks(r, bySlug, error) {
  const s = status(r)
  const next = r.fm["superseded-by"] ?? null
  const prev = isStringList(r.fm.supersedes) ? r.fm.supersedes : []
  if (s === "undecided" && (next !== null || prev.length > 0)) {
    error("an undecided record neither supersedes nor is superseded")
    return
  }
  if (s === "superseded" && next === null) error("status superseded needs superseded-by")
  if (s !== "superseded" && next !== null) error(`superseded-by is set but status is ${s}`)
  if (typeof next === "string") {
    const target = bySlug.get(next)
    if (!target) error(`superseded-by names no record: ${next}`)
    else if (!(isStringList(target.fm.supersedes) && target.fm.supersedes.includes(r.slug))) {
      error(`superseded-by ${next}, but ${next} doesn't list ${r.slug} in supersedes`)
    }
  }
  for (const old of prev) {
    const target = bySlug.get(old)
    if (!target) error(`supersedes names no record: ${old}`)
    else if (target.fm["superseded-by"] !== r.slug) {
      error(`supersedes ${old}, but ${old} isn't superseded-by ${r.slug}`)
    }
  }
}

/** @param {string[]} files @param {string[]} globs @returns {string[]} */
export function scopeErrors(files, globs) {
  return globs
    .filter((glob) => {
      const isMatch = picomatch(glob, { dot: true })
      return !files.some((f) => isMatch(f))
    })
    .map((glob) => `scope glob matches no file: ${glob}`)
}

/** @param {string} root @param {string[]} files @param {unknown[]} exemplars @returns {string[]} */
export function exemplarErrors(root, files, exemplars) {
  /** @type {string[]} */
  const errors = []
  if (exemplars.length > MAX_EXEMPLARS) errors.push(`at most ${MAX_EXEMPLARS} exemplars, found ${exemplars.length}`)
  const fileSet = new Set(files)
  exemplars.forEach((item, i) => {
    const ex = /** @type {Record<string, unknown>} */ (item)
    if (!ex || typeof ex !== "object" || typeof ex.path !== "string") {
      errors.push(`exemplars[${i}] needs a path`)
      return
    }
    for (const key of Object.keys(ex)) {
      if (!EXEMPLAR_KEYS.includes(key)) errors.push(`exemplars[${i}]: unknown key "${key}"`)
    }
    if (!fileSet.has(ex.path)) {
      errors.push(`exemplar path doesn't exist: ${ex.path}`)
      return
    }
    if (ex.symbol === undefined) return
    if (typeof ex.symbol !== "string" || ex.symbol === "") {
      errors.push(`exemplars[${i}].symbol must be a non-empty string`)
      return
    }
    if (!hasWholeWord(readFileSync(join(root, ex.path), "utf8"), ex.symbol)) {
      errors.push(`exemplar symbol ${ex.symbol} not found in ${ex.path}`)
    }
  })
  return errors
}

/**
 * Pointers are checked only on records in force. A superseded or deprecated record's code has moved
 * on or is gone, and nobody keeps its pointers current.
 * @param {string} root @param {AdrRecord} r @param {string[]} files @param {(m: string) => void} error
 */
function lintPointers(root, r, files, error) {
  if (status(r) === "superseded" || status(r) === "deprecated") return
  const scope = isStringList(r.fm.scope) ? r.fm.scope : []
  if (status(r) !== "undecided" && scope.length === 0) error("scope must list at least one glob")
  scopeErrors(files, scope).forEach(error)
  exemplarErrors(root, files, Array.isArray(r.fm.exemplars) ? r.fm.exemplars : []).forEach(error)
}

/**
 * Slugs are permanent: every record at the base must still exist. An accepted record's Decision is
 * superseded, not rewritten, so a changed Decision is a warning for the reviewer.
 * @param {string} root @param {string} ref @param {Map<string, AdrRecord>} bySlug
 * @param {(where: string, m: string) => void} error @param {(where: string, m: string) => void} warn
 */
function lintAgainstBase(root, ref, bySlug, error, warn) {
  const base = mergeBase(root, ref)
  const dir = recordDir(root)
  const baseFiles = filesAt(root, base, dir).filter((f) => f.endsWith(".md") && f !== `${dir}/README.md`)
  for (const file of baseFiles) {
    const slug = file.slice(dir.length + 1, -3)
    const current = bySlug.get(slug)
    if (!current) {
      error(file, `record was deleted or renamed since ${ref}; slugs are permanent, supersede or deprecate instead`)
      continue
    }
    const old = parseRecord(slug, file, showAt(root, base, file))
    if (status(old) !== "accepted") continue
    const before = sectionContent(section(old, "Decision")?.body ?? "")
    const after = sectionContent(section(current, "Decision")?.body ?? "")
    if (before !== after) {
      warn(file, `## Decision changed on a record accepted at ${ref}; supersede it unless this is a wording fix`)
    }
  }
}

/**
 * @param {string} root @param {{ base?: string }} [opts]
 * @returns {{ errors: Finding[], warnings: Finding[], records: number }}
 */
export function lint(root, opts = {}) {
  /** @type {Finding[]} */
  const errors = []
  /** @type {Finding[]} */
  const warnings = []
  const error = (/** @type {string} */ where, /** @type {string} */ message) => errors.push({ where, message })
  const warn = (/** @type {string} */ where, /** @type {string} */ message) => warnings.push({ where, message })

  const config = readConfig(root)
  if (config.errors.length > 0) {
    for (const message of config.errors) error(CONFIG_FILE, message)
    return { errors, warnings, records: 0 }
  }

  const vocab = loadVocabulary(root)
  for (const message of vocab.errors) error(vocab.file, message)

  const records = loadRecords(root)
  const bySlug = new Map(records.map((r) => [r.slug, r]))
  const files = listFiles(root)

  for (const r of records) {
    const e = (/** @type {string} */ m) => error(r.file, m)
    if (!SLUG_RE.test(r.slug)) e(`filename "${r.slug}" is not a valid slug (lowercase words joined by -)`)
    const usable = lintFrontmatter(r, e)
    if (usable) {
      const own = recordTags(r)
      if (own.length < 1 || own.length > MAX_TAGS) e(`needs 1–${MAX_TAGS} tags, has ${own.length}`)
      for (const t of own) if (!vocab.tags.has(t)) e(unknownTagMessage(vocab, t))
      lintLinks(r, bySlug, e)
      lintPointers(root, r, files, e)
    }
    lintSections(r, e)
  }

  for (const m of scanMarkers(root, files)) {
    const where = `${m.file}:${m.line}`
    const record = bySlug.get(m.slug)
    if (!record) error(where, `marker names no record: ${m.slug}`)
    else if (status(record) === "superseded" || status(record) === "deprecated") {
      const next = record.fm["superseded-by"]
      warn(where, `marker names ${status(record)} record ${m.slug}${next ? `; migrate to ${next}` : ""}`)
    }
  }

  const usage = tagUsage(records)
  for (const name of vocab.tags.keys()) {
    if (!usage.has(name)) warn(vocab.file, `tag ${name} is used by no record`)
  }

  if (opts.base) lintAgainstBase(root, opts.base, bySlug, error, warn)

  return { errors, warnings, records: records.length }
}
