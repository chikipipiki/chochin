import { join } from "node:path"
import { config, isSkippedPath, type ChochinConfig } from "../core/config.ts"
import { readTextFile } from "../core/fs.ts"
import { gitGrep, listFiles, untrackedFiles } from "../core/git.ts"
import { escapeRegExp } from "../core/regex.ts"

export interface Marker {
  file: string
  line: number
  slug: string
  text: string
}

/** `<marker> <slug>:`, using the repo's marker word (default `ADR`). */
function markerPattern(marker: string): RegExp {
  return new RegExp(`(?<!\\w)${escapeRegExp(marker)} ([a-z0-9]+(?:-[a-z0-9]+)*):`, "g")
}

/** POSIX ERE pre-filter for `git grep -E` (exact `(?<!\w)` filtering is applied in JS per matched line). */
function markerPosixPattern(marker: string): string {
  return `${escapeRegExp(marker)} [a-z0-9]+(-[a-z0-9]+)*:`
}

/** Whether `file` should be scanned for code markers (excludes records dir, tags file, and `skip` paths). */
function isScanned(cfg: ChochinConfig, file: string): boolean {
  return !file.startsWith(`${cfg.records}/`) && file !== cfg.tags && !isSkippedPath(cfg.skip, file)
}

/** Extracts all markers on a single line. */
function extractLineMarkers(file: string, lineNum: number, line: string, pattern: RegExp): Marker[] {
  const found: Marker[] = []
  pattern.lastIndex = 0
  for (const m of line.matchAll(pattern)) {
    const text = line
      .slice(m.index)
      .replace(/\s*(\*\/|-->)\s*$/, "")
      .trim()
    found.push({ file, line: lineNum, slug: m[1], text })
  }
  return found
}

/** Extracts all in-code markers from file text content. */
function parseMarkers(file: string, content: string, marker: string | RegExp = "ADR"): Marker[] {
  const pattern = typeof marker === "string" ? markerPattern(marker) : marker
  const found: Marker[] = []
  const lines = content.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    found.push(...extractLineMarkers(file, i + 1, lines[i], pattern))
  }
  return found
}

function scanFile(root: string, file: string, compiled: RegExp): Marker[] {
  const text = readTextFile(join(root, file))
  if (text === null) return []
  return parseMarkers(file, text, compiled)
}

/** Scans a targeted list of repo-relative files for markers. */
export function scanMarkers(root: string, files: readonly string[]): Marker[] {
  if (files.length === 0) return []
  const cfg = config(root)
  const scanned = files.filter((f) => isScanned(cfg, f))
  if (scanned.length === 0) return []
  const pattern = markerPattern(cfg.marker)
  return scanned.flatMap((f) => scanFile(root, f, pattern))
}

/**
 * Full-repository marker scan accelerated with `git grep -n -I -E` for tracked files plus JS scan
 * only for untracked files, avoiding reading every tracked file in large monorepos.
 */
export function scanAllMarkers(root: string): Marker[] {
  const cfg = config(root)
  const pattern = markerPattern(cfg.marker)
  const grepHits = gitGrep(root, markerPosixPattern(cfg.marker))
  if (grepHits === null) {
    return listFiles(root)
      .filter((f) => isScanned(cfg, f))
      .flatMap((f) => scanFile(root, f, pattern))
  }

  const found: Marker[] = []
  for (const hit of grepHits) {
    if (!isScanned(cfg, hit.file)) continue
    found.push(...extractLineMarkers(hit.file, hit.line, hit.content, pattern))
  }
  for (const file of untrackedFiles(root)) {
    if (!isScanned(cfg, file)) continue
    found.push(...scanFile(root, file, pattern))
  }
  return found
}
