import { existsSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { recordDir } from "../core/config.ts"
import { CliError } from "../core/errors.ts"
import { changedFiles, filesAt, mergeBase, showAt } from "../core/git.ts"
import { scanAllMarkers, scanMarkers, type Marker } from "../scan/markers.ts"
import { AdrRecord } from "./record.ts"
import { RecordRepository } from "./repository.ts"
import { DEFAULT_STATUSES, STALE_STATUSES, newestFirst } from "./search.ts"

export interface Applicable {
  record: AdrRecord
  reasons: string[]
}

export interface StaleMarker {
  marker: Marker
  record: AdrRecord
}

export interface ApplicableResult {
  applicable: Applicable[]
  stale: StaleMarker[]
}

export type RecordChange = "added" | "resolved" | "superseded" | "deprecated" | "edited"

export interface ChangedRecord {
  record: AdrRecord
  change: RecordChange
}

/**
 * Expands repo-relative directories to the files under them; non-existent paths pass through unchanged
 * so planned files still match scope globs.
 */
export function expandPaths(rels: readonly string[], files: readonly string[]): string[] {
  const out = new Set<string>()
  for (const rel of rels) {
    const under = files.filter((f) => rel === "" || f.startsWith(`${rel}/`))
    if (under.length > 0) under.forEach((f) => out.add(f))
    else out.add(rel)
  }
  return [...out]
}

/**
 * Records whose `scope` matches `paths` or whose in-code marker appears in one of those files.
 */
export function applicableTo(
  root: string,
  records: readonly AdrRecord[],
  paths: readonly string[],
): ApplicableResult {
  const bySlug = new Map(records.map((r) => [r.slug, r]))
  const hits = new Map<string, Applicable>()
  const add = (record: AdrRecord, reason: string): void => {
    const entry = hits.get(record.slug) ?? { record, reasons: [] }
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason)
    hits.set(record.slug, entry)
  }

  for (const r of records) {
    if (!(DEFAULT_STATUSES as readonly string[]).includes(r.status)) continue
    for (const glob of r.scope) {
      if (glob.trim() === "") continue
      try {
        const isMatch = picomatch(glob, { dot: true })
        if (paths.some((p) => isMatch(p))) add(r, `scope ${glob}`)
      } catch {
        // Ignore malformed globs so one broken ADR never suppresses briefings for healthy ADRs.
      }
    }
  }

  const stale: StaleMarker[] = []
  const existing = paths.filter((p) => existsSync(join(root, p)))
  for (const marker of scanMarkers(root, existing)) {
    const record = bySlug.get(marker.slug)
    if (!record) continue
    if ((STALE_STATUSES as readonly string[]).includes(record.status)) stale.push({ marker, record })
    else if ((DEFAULT_STATUSES as readonly string[]).includes(record.status)) {
      add(record, `marker ${marker.file}:${marker.line}`)
    }
  }

  const applicable = [...hits.values()].sort((a, b) => newestFirst(a.record, b.record))
  return { applicable, stale }
}

export function applicableToDiff(root: string, records: readonly AdrRecord[], ref: string): ApplicableResult {
  return applicableTo(root, records, changedFiles(root, ref))
}

/**
 * Records added or modified since the merge base with `ref`, categorized by status transition.
 */
export function changedRecords(root: string, records: readonly AdrRecord[], ref: string): ChangedRecord[] {
  const base = mergeBase(root, ref)
  const atBase = new Set(filesAt(root, base, recordDir(root)))
  const changed = new Set(changedFiles(root, ref))
  const out: ChangedRecord[] = []
  for (const record of records.filter((r) => changed.has(r.file))) {
    if (!atBase.has(record.file)) {
      out.push({ record, change: "added" })
      continue
    }
    const before = AdrRecord.parse(record.slug, record.file, showAt(root, base, record.file)).status
    const after = record.status
    let change: RecordChange = "edited"
    if (before !== after && (after === "superseded" || after === "deprecated")) change = after
    else if (before === "undecided" && after === "accepted") change = "resolved"
    out.push({ record, change })
  }
  return out
}

/** Finds every in-code marker referencing `slug`. */
export function refs(root: string, slug: string): Marker[] {
  if (!new RecordRepository(root).find(slug)) throw new CliError(`no record named ${slug}`, 1)
  return scanAllMarkers(root).filter((m) => m.slug === slug)
}
