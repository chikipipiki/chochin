import { readFileSync, statSync } from "node:fs"
import { parseDocument, type Document } from "yaml"

/** YAML formatting style: compact flow collections without line wrapping. */
export const YAML_STYLE = { flowCollectionPadding: false, lineWidth: 0 } as const

export interface FrontmatterResult {
  frontmatterRaw: string | null
  body: string
  doc: Document | null
  data: Record<string, unknown>
}

/**
 * Reads a regular UTF-8 text file safely (TOCTOU-safe and skips binary files containing NUL in the first 8KB).
 * Returns null if the file is missing, unreadable, not a regular file, or binary.
 */
export function readTextFile(absPath: string): string | null {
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
 */
export function parseFrontmatter(text: string): FrontmatterResult {
  const normalized = text.replace(/\r\n/g, "\n")
  const match = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(normalized)
  const frontmatterRaw = match ? (match[1] ?? "") : null
  const body = match ? normalized.slice(match[0].length) : normalized
  const doc = frontmatterRaw === null ? null : parseDocument(frontmatterRaw)
  const parsed: unknown = doc && doc.errors.length === 0 ? doc.toJS() : null
  const data =
    parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  return { frontmatterRaw, body, doc, data }
}
