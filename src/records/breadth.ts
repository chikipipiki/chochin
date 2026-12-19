// How many tracked files a record's scope covers, cached by HEAD in memory and in the hook state dir.
import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import picomatch from "picomatch"
import { git, resolveHead } from "../core/git.ts"
import { existingStateDir } from "../core/state-dir.ts"

interface BreadthCache {
  head: string
  counts: Record<string, number>
}

const memory = new Map<string, BreadthCache>()
const trackedByHead = new Map<string, string[]>()

function cacheFile(root: string): string | null {
  const dir = existingStateDir()
  if (!dir) return null
  const id = createHash("sha256").update(root).digest("hex").slice(0, 24)
  return join(dir, "breadth", `${id}.json`)
}

function loadCache(root: string, head: string): BreadthCache {
  const inMemory = memory.get(root)
  if (inMemory?.head === head) return inMemory
  const file = cacheFile(root)
  if (file) {
    try {
      const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<BreadthCache>
      if (raw.head === head && raw.counts && typeof raw.counts === "object") {
        const cache = { head, counts: raw.counts }
        memory.set(root, cache)
        return cache
      }
    } catch {
      // A missing or unreadable cache file is rebuilt.
    }
  }
  const fresh = { head, counts: {} }
  memory.set(root, fresh)
  return fresh
}

function saveCache(root: string, cache: BreadthCache): void {
  const file = cacheFile(root)
  if (!file) return
  try {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    const tmp = `${file}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(cache), { mode: 0o600 })
    renameSync(tmp, file)
  } catch {
    // The in-memory cache still serves this process.
  }
}

function trackedFiles(root: string, head: string): string[] {
  const key = `${root}\0${head}`
  let files = trackedByHead.get(key)
  if (!files) {
    files = git(["-c", "core.quotepath=false", "ls-files", "-z"], root).split("\0").filter(Boolean)
    trackedByHead.set(key, files)
  }
  return files
}

/** Cache key for a scope: its globs, sorted and deduplicated. */
function scopeKey(scope: readonly string[]): string {
  return [...new Set(scope.map((g) => g.trim()).filter(Boolean))].sort().join("\n")
}

/**
 * Tracked files (`git ls-files`) matched by any glob of each scope, keyed by {@link scopeKey}. Counts are
 * cached by HEAD in memory and in the hook state dir, so a scope edit recomputes only that scope.
 * Throws if git fails.
 */
export function scopeBreadths(root: string, scopes: ReadonlyArray<readonly string[]>): Map<string, number> {
  const head = resolveHead(root) ?? "unborn"
  const cache = loadCache(root, head)
  const out = new Map<string, number>()
  let dirty = false
  for (const scope of scopes) {
    const key = scopeKey(scope)
    if (out.has(key)) continue
    let count = cache.counts[key]
    if (typeof count !== "number") {
      const matchers = key
        .split("\n")
        .filter(Boolean)
        .flatMap((glob) => {
          try {
            return [picomatch(glob, { dot: true })]
          } catch {
            return []
          }
        })
      count = matchers.length === 0 ? 0 : trackedFiles(root, head).filter((f) => matchers.some((m) => m(f))).length
      cache.counts[key] = count
      dirty = true
    }
    out.set(key, count)
  }
  if (dirty) saveCache(root, cache)
  return out
}

/** Breadth of one scope out of a {@link scopeBreadths} result. */
export function breadthOf(breadths: ReadonlyMap<string, number>, scope: readonly string[]): number {
  return breadths.get(scopeKey(scope)) ?? 0
}

/** Clears the in-process caches (tests). */
export function resetBreadthCache(): void {
  memory.clear()
  trackedByHead.clear()
}
