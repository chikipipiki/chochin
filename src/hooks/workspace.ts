import { existsSync, realpathSync } from "node:fs"
import { join, relative } from "node:path"
import { CONFIG_FILE, findRoot } from "../core/config.ts"
import { reposUnder } from "../core/git.ts"
import { toPosix } from "../core/paths.ts"

export interface LocatedRepo {
  root: string
  label: string | null
}

function isChochinRoot(path: string): boolean {
  if (!existsSync(join(path, CONFIG_FILE))) return false
  const root = findRoot(path)
  return root !== null && relative(realpathSync.native(path), root) === ""
}

/**
 * Deduplicates workspace directories by canonical native realpath, skipping missing/unreadable dirs.
 */
export function canonicalDirs(dirs: readonly string[]): string[] {
  const out: string[] = []
  const seenDirs = new Set<string>()
  for (const dir of dirs) {
    if (!dir) continue
    try {
      const real = realpathSync.native(dir)
      if (!seenDirs.has(real)) {
        seenDirs.add(real)
        out.push(real)
      }
    } catch {
      // Ignore missing or unreadable workspace directories.
    }
  }
  return out
}

/**
 * Locates opted-in Chochin repos holding or up to two levels below `workspaceDirs`.
 */
export function locateRepos(workspaceDirs: readonly string[]): LocatedRepo[] {
  const dirs = canonicalDirs(workspaceDirs)
  const found: Array<{ root: string; label: string | null; isHome: boolean }> = []
  const seenRoots = new Set<string>()

  for (const dir of dirs) {
    const root = findRoot(dir)
    if (root && !seenRoots.has(root)) {
      seenRoots.add(root)
      found.push({ root, label: null, isHome: true })
    }
    const below = reposUnder(dir, 2, isChochinRoot).sort()
    for (const path of below) {
      const subRoot = realpathSync.native(path)
      if (seenRoots.has(subRoot)) continue
      seenRoots.add(subRoot)
      const rel = toPosix(relative(dir, path))
      found.push({ root: subRoot, label: dirs.length > 1 ? subRoot : rel, isHome: false })
    }
  }

  const homeCount = found.filter((r) => r.isHome).length
  return found.map(({ root, label, isHome }) => ({
    root,
    label: isHome ? (homeCount > 1 ? root : null) : label,
  }))
}
