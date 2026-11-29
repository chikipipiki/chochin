import { CONFIG_FILE, readConfig, recordDir } from "../core/config.ts"
import { filesAt, listFiles, mergeBase, showAt } from "../core/git.ts"
import { scanAllMarkers } from "../scan/markers.ts"
import { SLUG_RE } from "../vocab/stem.ts"
import { Vocabulary, tagUsage } from "../vocab/vocabulary.ts"
import { AdrRecord, FRONTMATTER_KEYS, STATUSES, isRecordStatus, sectionContent } from "./record.ts"
import { RecordRepository } from "./repository.ts"
import { MAX_TAGS, exemplarErrors, scopeErrors } from "./validate.ts"

export interface Finding {
  where: string
  message: string
}

export interface LintResult {
  errors: Finding[]
  warnings: Finding[]
  records: number
}

export interface LintOptions {
  base?: string
}

const ACCEPTED_SECTIONS = ["Context", "Decision", "Why", "Consequences", "Reuse"] as const
const UNDECIDED_SECTIONS = ["Context", "Options", "Current state"] as const

function requiredSectionSets(r: AdrRecord): readonly (readonly string[])[] {
  const s = r.status
  if (s === "undecided") return [UNDECIDED_SECTIONS]
  if (s === "deprecated") return [ACCEPTED_SECTIONS, UNDECIDED_SECTIONS]
  return [ACCEPTED_SECTIONS]
}

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string")

function isIsoDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
}

function lintFrontmatter(r: AdrRecord, error: (m: string) => void): boolean {
  if (r.frontmatterRaw === null || !r.doc) {
    error("missing frontmatter (--- … --- at the top of the file)")
    return false
  }
  if (r.doc.errors.length > 0) {
    for (const e of r.doc.errors) error(`frontmatter: ${e.message.split("\n")[0]}`)
    return false
  }
  const raw: unknown = r.doc.toJS()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    error("frontmatter must be a YAML mapping")
    return false
  }
  const fm = raw as Record<string, unknown>
  for (const key of Object.keys(fm)) {
    if (!(FRONTMATTER_KEYS as readonly string[]).includes(key)) error(`unknown frontmatter key "${key}"`)
  }
  if (!isRecordStatus(fm.status)) {
    error(`status must be one of: ${STATUSES.join(", ")}`)
  }
  if (typeof fm.date !== "string" || !isIsoDate(fm.date)) error("date must be an ISO date (YYYY-MM-DD)")
  if (!isStringList(fm.tags)) error("tags must be a list")
  for (const key of ["scope", "supersedes"] as const) {
    if (key in fm && !isStringList(fm[key])) error(`${key} must be a list of strings`)
  }
  if ("exemplars" in fm && !Array.isArray(fm.exemplars)) error("exemplars must be a list")
  if ("superseded-by" in fm && fm["superseded-by"] !== null && typeof fm["superseded-by"] !== "string") {
    error("superseded-by must be a slug or null")
  }
  return true
}

function lintSections(r: AdrRecord, error: (m: string) => void): void {
  if (r.titles.length !== 1) error(`expected exactly one "# Title" line, found ${r.titles.length}`)
  const names = r.sections.map((s) => s.name)
  const sets = requiredSectionSets(r)
  const fits = sets.find((req) => req.every((n, i) => names[i] === n))
  if (fits) {
    for (const n of fits) {
      const s = r.section(n)
      if (s && sectionContent(s.body) === "") error(`## ${n} is empty`)
    }
    return
  }
  const req = sets.find((set) => set.every((n) => names.includes(n))) ?? sets[0]
  const missing = req.filter((n) => !names.includes(n))
  if (missing.length > 0) error(`missing section(s): ${missing.map((n) => `## ${n}`).join(", ")}`)
  else error(`sections out of order; the first ones must be: ${req.join(", ")}`)
}

function lintLinks(r: AdrRecord, bySlug: ReadonlyMap<string, AdrRecord>, error: (m: string) => void): void {
  const s = r.status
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

function lintPointers(root: string, r: AdrRecord, files: readonly string[], error: (m: string) => void): void {
  if (r.status === "superseded" || r.status === "deprecated") return
  const scope = isStringList(r.fm.scope) ? r.fm.scope : []
  if (r.status !== "undecided" && scope.length === 0) error("scope must list at least one glob")
  scopeErrors(files, scope).forEach(error)
  exemplarErrors(root, files, Array.isArray(r.fm.exemplars) ? r.fm.exemplars : []).forEach(error)
}

/** Checks slug permanence and warns when an accepted record's `## Decision` changed since `ref`. */
function lintAgainstBase(
  root: string,
  ref: string,
  bySlug: ReadonlyMap<string, AdrRecord>,
  error: (where: string, m: string) => void,
  warn: (where: string, m: string) => void,
): void {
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
    const old = AdrRecord.parse(slug, file, showAt(root, base, file))
    if (old.status !== "accepted") continue
    const before = sectionContent(old.section("Decision")?.body ?? "")
    const after = sectionContent(current.section("Decision")?.body ?? "")
    if (before !== after) {
      warn(file, `## Decision changed on a record accepted at ${ref}; supersede it unless this is a wording fix`)
    }
  }
}

/**
 * Validates `.chochin.yaml`, tag vocabulary, all records, code markers (via fast `scanAllMarkers`),
 * unused tags, and optional base-commit invariants.
 */
export function lint(root: string, opts: LintOptions = {}): LintResult {
  const errors: Finding[] = []
  const warnings: Finding[] = []
  const error = (where: string, message: string): void => {
    errors.push({ where, message })
  }
  const warn = (where: string, message: string): void => {
    warnings.push({ where, message })
  }

  const cfg = readConfig(root)
  if (cfg.errors.length > 0) {
    for (const message of cfg.errors) error(CONFIG_FILE, message)
    return { errors, warnings, records: 0 }
  }

  const vocab = Vocabulary.load(root)
  for (const message of vocab.errors) error(vocab.file, message)

  const records = new RecordRepository(root).loadAll()
  const bySlug = new Map(records.map((r) => [r.slug, r]))
  const files = listFiles(root)

  for (const r of records) {
    const e = (m: string): void => error(r.file, m)
    if (!SLUG_RE.test(r.slug)) e(`filename "${r.slug}" is not a valid slug (lowercase words joined by -)`)
    const usable = lintFrontmatter(r, e)
    if (usable) {
      const own = r.tags
      if (own.length < 1 || own.length > MAX_TAGS) e(`needs 1–${MAX_TAGS} tags, has ${own.length}`)
      for (const t of own) if (!vocab.has(t)) e(vocab.unknownTagMessage(t))
      lintLinks(r, bySlug, e)
      lintPointers(root, r, files, e)
    }
    lintSections(r, e)
  }

  for (const m of scanAllMarkers(root)) {
    const where = `${m.file}:${m.line}`
    const record = bySlug.get(m.slug)
    if (!record) error(where, `marker names no record: ${m.slug}`)
    else if (record.status === "superseded" || record.status === "deprecated") {
      const next = record.supersededBy
      warn(where, `marker names ${record.status} record ${m.slug}${next ? `; migrate to ${next}` : ""}`)
    }
  }

  const usage = tagUsage(records)
  for (const name of vocab.tags.keys()) {
    if (!usage.has(name)) warn(vocab.file, `tag ${name} is used by no record`)
  }

  if (opts.base) lintAgainstBase(root, opts.base, bySlug, error, warn)

  return { errors, warnings, records: records.length }
}
