// Files grep-style output lines name (a shell grep/rg/`git grep`, or a harness's content search as its adapter reads it).
import { readdirSync, statSync } from "node:fs"
import { basename, dirname, isAbsolute, resolve } from "node:path"

/** Most distinct files one search's output briefs on, and most output lines looked at. */
const MAX_FILES = 50
const MAX_LINES = 2000
/** Separators tried per line before giving up on it, and the longest prefix taken as a path. */
const MAX_TRIES = 32
const MAX_PATH = 1024

function isFile(abs: string): boolean {
  try {
    return statSync(abs).isFile()
  } catch {
    return false
  }
}

/**
 * Absolute paths of the files grep-style output lines (`grep`, `rg`, `git grep`, the Grep tool) were printed from, at
 * most {@link MAX_FILES}: each line starts with its path, then `:` (a match) or `-` (a context line), with or without a
 * line number; `--` separates groups. Relative paths are tried against each of `bases` in turn. `named` are paths
 * given apart from the lines. With `only`, a line counts only when its path is one of those files (a command's output
 * may hold other commands' lines too).
 */
export function contentLineFiles(
  content: string,
  bases: readonly string[],
  named: readonly string[] = [],
  only?: ReadonlySet<string>,
): string[] {
  const roots = [...new Set(bases)]
  const known = new Map<string, string | null>()
  const lookup = (prefix: string): string | null => {
    const hit = known.get(prefix)
    if (hit !== undefined) return hit
    let found: string | null = null
    const ok = (abs: string): boolean => (only ? only.has(abs) : isFile(abs))
    if (isAbsolute(prefix)) found = ok(prefix) ? prefix : null
    else for (const base of roots) {
      const abs = resolve(base, prefix)
      if (ok(abs)) {
        found = abs
        break
      }
    }
    known.set(prefix, found)
    return found
  }

  // Whether a longer prefix could name a file too: `abs`'s directory holds a name that starts with its own plus `:`
  // or `-` (a sibling file, or the directory a longer path goes through).
  const entries = new Map<string, string[]>()
  const mayExtend = (abs: string): boolean => {
    const dir = dirname(abs)
    let names = entries.get(dir)
    if (!names) {
      try {
        names = readdirSync(dir)
      } catch {
        names = []
      }
      entries.set(dir, names)
    }
    const base = basename(abs)
    return names.some((n) => n.length > base.length && n.startsWith(base) && (n[base.length] === ":" || n[base.length] === "-"))
  }

  const files = new Set<string>()
  const add = (abs: string | null): void => {
    if (abs && files.size < MAX_FILES) files.add(abs)
  }
  for (const name of named) add(lookup(name))

  const lines = content.split(/\r?\n/, MAX_LINES)
  for (const line of lines) {
    if (files.size >= MAX_FILES) break
    if (line.length === 0 || line === "--") continue
    // The path is the longest prefix before a `:` or `-` that names a file (paths may hold either). Scanning stops at
    // the first file found unless a longer one could exist beside it.
    let tries = 0
    let best: string | null = null
    for (let i = 1; i < line.length && i <= MAX_PATH && tries < MAX_TRIES; i++) {
      const ch = line[i]
      if (ch !== ":" && ch !== "-") continue
      tries++
      const abs = lookup(line.slice(0, i))
      if (abs) {
        best = abs
        if (!mayExtend(abs)) break
      }
    }
    add(best)
  }
  return [...files]
}
