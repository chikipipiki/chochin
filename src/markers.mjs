// @ts-check
import { readFileSync, existsSync, statSync } from "node:fs"
import { join } from "node:path"
import { config, isSkipped } from "./config.mjs"
import { recordDir } from "./load.mjs"

/** `<marker> <slug>:`, with the repo's marker word (ADR unless .chochin.yaml says otherwise). @param {string} marker */
export function markerPattern(marker) {
  return new RegExp(`(?<!\\w)${marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} ([a-z0-9]+(?:-[a-z0-9]+)*):`, "g")
}

/** @typedef {{ file: string, line: number, slug: string, text: string }} Marker */

/** @param {string} root @param {string} file */
export function isScanned(root, file) {
  return !file.startsWith(`${recordDir(root)}/`) && !isSkipped(root, file)
}

/** @param {string} root @param {string} file @returns {Marker[]} */
export function scanFile(root, file) {
  const path = join(root, file)
  if (!existsSync(path) || !statSync(path).isFile()) return []
  const buf = readFileSync(path)
  if (buf.subarray(0, 8192).includes(0)) return []
  /** @type {Marker[]} */
  const found = []
  const pattern = markerPattern(config(root).marker)
  const lines = buf.toString("utf8").split(/\r?\n/)
  lines.forEach((line, i) => {
    for (const m of line.matchAll(pattern)) {
      const text = line
        .slice(m.index)
        .replace(/\s*(\*\/|-->)\s*$/, "")
        .trim()
      found.push({ file, line: i + 1, slug: m[1], text })
    }
  })
  return found
}

/** @param {string} root @param {string[]} files */
export function scanMarkers(root, files) {
  return files.filter((f) => isScanned(root, f)).flatMap((f) => scanFile(root, f))
}
