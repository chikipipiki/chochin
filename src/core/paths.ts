import { existsSync, realpathSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"

/** Normalizes platform separators to POSIX `/`. */
export function toPosix(value: string): string {
  return value.split("\\").join("/")
}

/**
 * Normalizes a repo-relative path string (slashes to `/`, strips leading `./`, preserves optional trailing `/`).
 */
export function normalizeRepoPath(value: string): string {
  let out = toPosix(value.trim())
  while (out.startsWith("./")) out = out.slice(2)
  return out
}

/**
 * Whether a `path.relative(root, target)` result stays inside `root` (does not falsely reject `..env`).
 */
export function isWithinRoot(rel: string): boolean {
  return rel !== ".." && !rel.startsWith("../") && !rel.startsWith("..\\") && !isAbsolute(rel)
}

/**
 * `path` made absolute against `base`; with no base directory a relative path names nothing (null). An absolute path
 * needs no base.
 */
export function resolveFrom(base: string | null | undefined, path: string): string | null {
  if (isAbsolute(path)) return resolve(path)
  return base ? resolve(base, path) : null
}

/**
 * Nearest existing directory at or above `abs`, returning null at a nonexistent filesystem root.
 */
export function existingDir(abs: string): string | null {
  let dir = dirname(abs)
  while (!existsSync(dir)) {
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
  return dir
}

/**
 * Resolves `abs` through `realpathSync.native` even when the final path does not exist yet
 * (resolving the nearest existing ancestor directory and joining the remaining relative suffix).
 */
export function resolveRealPath(abs: string): string | null {
  try {
    if (existsSync(abs)) return realpathSync.native(abs)
    const near = existingDir(abs)
    if (!near || !existsSync(near)) return null
    const dir = realpathSync.native(near)
    return join(dir, relative(near, abs))
  } catch {
    return null
  }
}
