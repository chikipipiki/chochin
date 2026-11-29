// @ts-check
import { existsSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { recordDir } from "../core/config.mjs"
import { CliError } from "../core/errors.mjs"
import { changedFiles, filesAt, mergeBase, showAt } from "../core/git.mjs"
import { scanAllMarkers, scanMarkers } from "../scan/markers.mjs"
import { loadRecords, parseRecord, status } from "./model.mjs"
import { DEFAULT_STATUSES, STALE_STATUSES, newestFirst } from "./search.mjs"

/** @typedef {import("./model.mjs").AdrRecord} AdrRecord */
/** @typedef {{ record: AdrRecord, reasons: string[] }} Applicable */
/** @typedef {{ marker: import("../scan/markers.mjs").Marker, record: AdrRecord }} StaleMarker */
/** @typedef {{ record: AdrRecord, change: "added" | "resolved" | "superseded" | "deprecated" | "edited" }} ChangedRecord */

/**
 * Expands repo-relative directories to the files under them; non-existent paths pass through unchanged
 * so planned files still match scope globs.
 * @param {string[]} rels @param {string[]} files
 */
export function expandPaths(rels, files) {
  const out = new Set()
  for (const rel of rels) {
    const under = files.filter((f) => rel === "" || f.startsWith(`${rel}/`))
    if (under.length > 0) under.forEach((f) => out.add(f))
    else out.add(rel)
  }
  return [...out]
}

/**
 * Records whose `scope` matches `paths` or whose in-code marker appears in one of those files.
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
 * Records added or modified since the merge base with `ref`, categorized by status transition.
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

/** Finds every in-code marker referencing `slug`. @param {string} root @param {string} slug */
export function refs(root, slug) {
  const records = loadRecords(root)
  if (!records.some((r) => r.slug === slug)) throw new CliError(`no record named ${slug}`, 1)
  return scanAllMarkers(root).filter((m) => m.slug === slug)
}
