// @ts-check
import { readFileSync, statSync } from "node:fs"
import { parseDocument } from "yaml"

/**
 * Reads a regular UTF-8 text file safely (TOCTOU-safe and skips binary files containing NUL in the first 8KB).
 * Returns null if the file is missing, unreadable, not a regular file, or binary.
 * @param {string} absPath
 * @returns {string | null}
 */
export function readTextFile(absPath) {
  try {
    if (!statSync(absPath).isFile()) return null
    const buf = readFileSync(absPath)
    if (buf.subarray(0, 8192).includes(0)) return null
    return buf.toString("utf8")
  } catch {
    return null
  }
}

/**
 * Splits optional YAML frontmatter (`--- ... ---`) from a Markdown string and parses it with `yaml`.
 * @param {string} text
 * @returns {{
 *   frontmatterRaw: string | null,
 *   body: string,
 *   doc: import("yaml").Document | null,
 *   data: Record<string, any>,
 * }}
 */
export function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n")
  const match = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(normalized)
  const frontmatterRaw = match ? (match[1] ?? "") : null
  const body = match ? normalized.slice(match[0].length) : normalized
  const doc = frontmatterRaw === null ? null : parseDocument(frontmatterRaw)
  const parsed = doc && doc.errors.length === 0 ? doc.toJS() : null
  const data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
  return { frontmatterRaw, body, doc, data }
}
