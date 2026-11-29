// @ts-check
import { existsSync, realpathSync } from "node:fs"
import { dirname, isAbsolute, join, relative } from "node:path"

/** Normalizes platform separators to POSIX `/`. @param {string} value */
export function toPosix(value) {
  return value.split("\\").join("/")
}

/**
 * Normalizes a repo-relative path string (slashes to `/`, strips leading `./`, preserves optional trailing `/`).
 * @param {string} value
 */
export function normalizeRepoPath(value) {
  let out = toPosix(value.trim())
  while (out.startsWith("./")) out = out.slice(2)
  return out
}

/**
 * Whether a `path.relative(root, target)` result stays inside `root` (does not falsely reject `..env`).
 * @param {string} rel
 */
export function isWithinRoot(rel) {
  return rel !== ".." && !rel.startsWith("../") && !rel.startsWith("..\\") && !isAbsolute(rel)
}

/**
 * Nearest existing directory at or above `abs`, returning null at a nonexistent filesystem root.
 * @param {string} abs
 */
export function existingDir(abs) {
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
 * @param {string} abs
 * @returns {string | null}
 */
export function resolveRealPath(abs) {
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
