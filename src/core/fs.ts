import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs"
import { parseDocument, type Document } from "yaml"

/** YAML formatting style: compact flow collections without line wrapping. */
export const YAML_STYLE = { flowCollectionPadding: false, lineWidth: 0 } as const

const BINARY_PROBE_BYTES = 8192

export interface FrontmatterResult {
  frontmatterRaw: string | null
  body: string
  doc: Document | null
  data: Record<string, unknown>
}

/**
 * Reads a regular UTF-8 text file safely (single open fd, skips non-regular files and binaries with NUL in the first 8KB).
 * Returns null if the file is missing, unreadable, not a regular file, or binary.
 */
export function readTextFile(absPath: string): string | null {
  let fd: number | null = null
  try {
    fd = openSync(absPath, "r")
    if (!fstatSync(fd).isFile()) return null
    const probe = Buffer.allocUnsafe(BINARY_PROBE_BYTES)
    let probeRead = 0
    while (probeRead < BINARY_PROBE_BYTES) {
      const n = readSync(fd, probe, probeRead, BINARY_PROBE_BYTES - probeRead, null)
      if (n === 0) break
      probeRead += n
    }
    const head = probe.subarray(0, probeRead)
    if (head.includes(0)) return null
    if (probeRead < BINARY_PROBE_BYTES) return head.toString("utf8")
    const rest = readFileSync(fd)
    return rest.length === 0 ? head.toString("utf8") : Buffer.concat([head, rest]).toString("utf8")
  } catch {
    return null
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd)
      } catch {
        // Best-effort close.
      }
    }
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
