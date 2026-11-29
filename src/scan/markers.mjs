// @ts-check
import { join } from "node:path"
import { config, isSkipped, recordDir, tagsFile } from "../core/config.mjs"
import { readTextFile } from "../core/fs.mjs"
import { gitGrep, listFiles, untrackedFiles } from "../core/git.mjs"

/** @typedef {{ file: string, line: number, slug: string, text: string }} Marker */

/** @param {string} s */
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** `<marker> <slug>:`, using the repo's marker word (default `ADR`). @param {string} marker */
export function markerPattern(marker) {
  return new RegExp(`(?<!\\w)${escapeRe(marker)} ([a-z0-9]+(?:-[a-z0-9]+)*):`, "g")
}

/** POSIX ERE pre-filter for `git grep -E` (exact `(?<!\w)` filtering is applied in JS per matched line). @param {string} marker */
function markerPosixPattern(marker) {
  return `${escapeRe(marker)} [a-z0-9]+(-[a-z0-9]+)*:`
}

/** Whether `file` should be scanned for code markers (excludes records dir, tags file, and `skip` paths). @param {string} root @param {string} file */
export function isScanned(root, file) {
  return !file.startsWith(`${recordDir(root)}/`) && file !== tagsFile(root) && !isSkipped(root, file)
}

/** Extracts all markers on a single line. @param {string} file @param {number} lineNum @param {string} line @param {RegExp} pattern @returns {Marker[]} */
function extractLineMarkers(file, lineNum, line, pattern) {
  /** @type {Marker[]} */
  const found = []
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

/** @param {string} root @param {string} file @param {RegExp} [compiled] @returns {Marker[]} */
export function scanFile(root, file, compiled) {
  const text = readTextFile(join(root, file))
  if (text === null) return []
  const pattern = compiled ?? markerPattern(config(root).marker)
  /** @type {Marker[]} */
  const found = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    found.push(...extractLineMarkers(file, i + 1, lines[i], pattern))
  }
  return found
}

/** Scans a targeted list of repo-relative files for markers. @param {string} root @param {string[]} files */
export function scanMarkers(root, files) {
  const scanned = files.filter((f) => isScanned(root, f))
  if (scanned.length === 0) return []
  const pattern = markerPattern(config(root).marker)
  return scanned.flatMap((f) => scanFile(root, f, pattern))
}

/**
 * Full-repository marker scan accelerated with `git grep -n -I -E` for tracked files plus JS scan
 * only for untracked files, avoiding reading every tracked file in large monorepos.
 * @param {string} root
 * @returns {Marker[]}
 */
export function scanAllMarkers(root) {
  const marker = config(root).marker
  const pattern = markerPattern(marker)
  const grepHits = gitGrep(root, markerPosixPattern(marker))
  if (grepHits === null) return scanMarkers(root, listFiles(root))

  /** @type {Marker[]} */
  const found = []
  for (const hit of grepHits) {
    if (!isScanned(root, hit.file)) continue
    found.push(...extractLineMarkers(hit.file, hit.line, hit.content, pattern))
  }
  for (const file of untrackedFiles(root)) {
    if (!isScanned(root, file)) continue
    found.push(...scanFile(root, file, pattern))
  }
  return found
}
