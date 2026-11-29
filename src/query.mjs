// @ts-check
import { existsSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { CliError, changedFiles, filesAt, listFiles, mergeBase, showAt } from "./repo.mjs"
import {
  STATUSES,
  date,
  loadRecords,
  parseRecord,
  recordDir,
  section,
  sectionContent,
  status,
  summary,
  title,
} from "./load.mjs"
import { scanMarkers } from "./markers.mjs"
import { recordTags, tagsForWord } from "./tags.mjs"

/** @typedef {import("./load.mjs").AdrRecord} AdrRecord */

const DEFAULT_STATUSES = ["accepted", "undecided"]
const STALE_STATUSES = ["superseded", "deprecated"]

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

/**
 * @param {AdrRecord[]} records
 * @param {{ tags?: string[], status?: string }} filter
 */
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
function newestFirst(a, b) {
  return date(b).localeCompare(date(a)) || a.slug.localeCompare(b.slug)
}

/** @param {AdrRecord} r */
export function formatLine(r) {
  const s = summary(r)
  return `${r.slug}  [${status(r)}]  ${title(r)}${s ? ` — ${s}` : ""}`
}

/** @param {AdrRecord[]} records @param {{ tags?: string[], status?: string }} filter */
export function list(records, filter) {
  return filterRecords(records, filter).sort(newestFirst)
}

/**
 * Each term scores 3 for a title (or slug) hit, 2 for a Decision/Context hit or, failing that, for naming
 * one of the record's tags or their keywords, and 1 for a hit anywhere else in the body. A record's score
 * is the sum over terms.
 * @param {AdrRecord[]} records @param {string} text @param {{ tags?: string[], status?: string }} filter
 * @param {import("./tags.mjs").Vocabulary} vocab
 * @returns {{ record: AdrRecord, score: number, viaTags: string[] }[]}
 */
export function search(records, text, filter, vocab) {
  const terms = text.toLowerCase().split(/\s+/).filter(Boolean)
  /** @type {{ record: AdrRecord, score: number, viaTags: string[] }[]} */
  const scored = []
  for (const r of filterRecords(records, filter)) {
    const head = `${r.slug} ${title(r)}`.toLowerCase()
    const primary = ["Decision", "Context"]
      .map((n) => section(r, n)?.body ?? "")
      .join("\n")
      .toLowerCase()
    const rest = r.sections
      .filter((s) => s.name !== "Decision" && s.name !== "Context")
      .map((s) => sectionContent(s.body))
      .join("\n")
      .toLowerCase()
    const own = recordTags(r)
    let score = 0
    /** @type {string[]} */
    const viaTags = []
    for (const term of terms) {
      score += (head.includes(term) ? 3 : 0) + (rest.includes(term) ? 1 : 0)
      if (primary.includes(term)) {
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

/**
 * Expands repo-relative paths: a directory becomes the repo files under it, and "" (the root) every file. A
 * path that doesn't exist yet stays as is, so a planned file can still be matched against scopes.
 * @param {string[]} rels @param {string[]} files
 */
export function expandPaths(rels, files) {
  const out = new Set()
  for (const rel of rels) {
    const under = files.filter((f) => rel === "" || f.startsWith(rel + "/"))
    if (under.length > 0) under.forEach((f) => out.add(f))
    else out.add(rel)
  }
  return [...out]
}

/**
 * @typedef {{ record: AdrRecord, reasons: string[] }} Applicable
 * @typedef {{ marker: import("./markers.mjs").Marker, record: AdrRecord }} StaleMarker
 */

/**
 * Records whose `scope` matches a path or whose marker sits in one of the files. Only accepted and
 * undecided records apply; a marker naming a superseded or deprecated record is stale.
 * @param {string} root @param {AdrRecord[]} records @param {string[]} paths
 * @returns {{ applicable: Applicable[], stale: StaleMarker[] }}
 */
export function applicableTo(root, records, paths) {
  const bySlug = new Map(records.map((r) => [r.slug, r]))
  /** @type {Map<string, Applicable>} */
  const hits = new Map()
  /** @param {AdrRecord} record @param {string} reason */
  const add = (record, reason) => {
    const entry = hits.get(record.slug) ?? { record, reasons: [] }
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason)
    hits.set(record.slug, entry)
  }

  for (const r of records) {
    if (!DEFAULT_STATUSES.includes(status(r))) continue
    const globs = Array.isArray(r.fm.scope) ? r.fm.scope.filter((g) => typeof g === "string") : []
    for (const glob of globs) {
      const isMatch = picomatch(glob, { dot: true })
      if (paths.some((p) => isMatch(p))) add(r, `scope ${glob}`)
    }
  }

  /** @type {StaleMarker[]} */
  const stale = []
  const existing = paths.filter((p) => existsSync(join(root, p)))
  for (const marker of scanMarkers(root, existing)) {
    const record = bySlug.get(marker.slug)
    if (!record) continue
    if (STALE_STATUSES.includes(status(record))) stale.push({ marker, record })
    else add(record, `marker ${marker.file}:${marker.line}`)
  }

  const applicable = [...hits.values()].sort((a, b) => newestFirst(a.record, b.record))
  return { applicable, stale }
}

/** @param {string} root @param {AdrRecord[]} records @param {string} ref */
export function applicableToDiff(root, records, ref) {
  return applicableTo(root, records, changedFiles(root, ref))
}

/**
 * @typedef {{ record: AdrRecord, change: "added" | "resolved" | "superseded" | "deprecated" | "edited" }} ChangedRecord
 */

/**
 * Records the diff since the merge base with `ref` adds or changes, named by what happened to their
 * status since that base.
 * @param {string} root @param {AdrRecord[]} records @param {string} ref
 * @returns {ChangedRecord[]}
 */
export function changedRecords(root, records, ref) {
  const base = mergeBase(root, ref)
  const atBase = new Set(filesAt(root, base, recordDir(root)))
  const changed = new Set(changedFiles(root, ref))
  /** @type {ChangedRecord[]} */
  const out = []
  for (const record of records.filter((r) => changed.has(r.file))) {
    if (!atBase.has(record.file)) {
      out.push({ record, change: "added" })
      continue
    }
    const before = status(parseRecord(record.slug, record.file, showAt(root, base, record.file)))
    const after = status(record)
    /** @type {ChangedRecord["change"]} */
    let change = "edited"
    if (before !== after && (after === "superseded" || after === "deprecated")) change = after
    else if (before === "undecided" && after === "accepted") change = "resolved"
    out.push({ record, change })
  }
  return out
}

/**
 * The PR comment body: records the PR adds or changes, records that apply to its changed files, and
 * stale markers. Empty when there is nothing to list, so the caller can skip the comment.
 * @param {ChangedRecord[]} changed @param {{ applicable: Applicable[], stale: StaleMarker[] }} result
 * @param {string} [linkBase] prefix that turns a record's repo path into a URL
 */
export function formatMarkdown(changed, { applicable, stale }, linkBase) {
  /** @param {AdrRecord} r */
  const name = (r) => (linkBase ? `[${title(r)}](${linkBase}${r.file})` : `\`${r.slug}\` ${title(r)}`)
  const inChanged = new Set(changed.map((c) => c.record.slug))
  const rest = applicable.filter((a) => !inChanged.has(a.record.slug))
  const lines = []

  if (changed.length > 0) {
    lines.push("**Records this PR adds or changes** — merging accepts them.", "")
    for (const { record, change } of changed) {
      const next = record.fm["superseded-by"]
      const by = change === "superseded" && next ? ` by \`${next}\`` : ""
      const s = summary(record)
      lines.push(`- **${change}**${by} · ${name(record)} \`${status(record)}\`${s ? ` — ${s}` : ""}`)
    }
  }

  if (rest.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Records that apply to the changed files**", "")
    for (const { record, reasons } of rest) {
      const open = status(record) === "undecided" ? " **Open question — don't settle it in this PR.**" : ""
      const s = summary(record)
      lines.push(`- ${name(record)} \`${status(record)}\`${open}${s ? ` — ${s}` : ""}`)
      lines.push(`  <sub>matched by ${reasons.map((r) => r.replace(/^(scope|marker) (.*)$/, "$1 `$2`")).join(" · ")}</sub>`)
    }
  }

  if (stale.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Stale markers** — their record is superseded or deprecated.", "")
    for (const { marker, record } of stale) {
      const next = record.fm["superseded-by"]
      const where = status(record) === "superseded" && next ? `superseded by \`${next}\`` : status(record)
      lines.push(`- \`${marker.file}:${marker.line}\` → \`${marker.slug}\` (${where})`)
    }
  }
  return lines
}

/** @param {{ applicable: Applicable[], stale: StaleMarker[] }} result */
export function formatApplicable({ applicable, stale }) {
  const lines = []
  for (const { record, reasons } of applicable) {
    lines.push(formatLine(record))
    for (const reason of reasons) lines.push(`    ${reason}`)
  }
  if (stale.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("Stale markers (their record is superseded or deprecated):")
    for (const { marker, record } of stale) {
      const next = record.fm["superseded-by"]
      const where = status(record) === "superseded" && next ? `superseded by ${next}` : status(record)
      lines.push(`  ${marker.file}:${marker.line}  ${marker.slug} (${where})`)
    }
  }
  if (lines.length === 0) lines.push("No ADRs apply.")
  return lines
}

/** @param {string} root @param {string} slug */
export function refs(root, slug) {
  const records = loadRecords(root)
  if (!records.some((r) => r.slug === slug)) throw new CliError(`no record named ${slug}`, 1)
  return scanMarkers(root, listFiles(root)).filter((m) => m.slug === slug)
}
