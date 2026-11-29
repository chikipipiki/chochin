// @ts-check
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs"
import { join } from "node:path"
import { CliError } from "./errors.mjs"

/** @type {Map<string, string>} */
const rootCache = new Map()

/** Clears cached git toplevel lookups (useful in tests that recreate directories). */
export function clearGitCache() {
  rootCache.clear()
}

/** @param {string[]} args @param {string} cwd */
export function git(args, cwd) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (e) {
    const stderr = /** @type {{ stderr?: string }} */ (e).stderr?.trim()
    throw new CliError(`git ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`, 1)
  }
}

/** @param {string} out */
function splitNul(out) {
  return out.split("\0").filter(Boolean)
}

/**
 * Canonical native git toplevel for `cwd`, memoized per canonical directory.
 * @param {string} cwd
 */
export function repoRoot(cwd) {
  let key = cwd
  try {
    key = realpathSync.native(cwd)
  } catch {}
  const cached = rootCache.get(key)
  if (cached && existsSync(join(cached, ".git"))) return cached
  const resolved = realpathSync.native(git(["rev-parse", "--show-toplevel"], key).trim())
  rootCache.set(key, resolved)
  rootCache.set(resolved, resolved)
  return resolved
}

/**
 * Directories up to `depth` levels below `dir` accepted by `isRepo`.
 * Stops descending into accepted directories and ignores dot-folders and `node_modules`.
 * @param {string} dir @param {number} depth @param {(path: string) => boolean} isRepo @returns {string[]}
 */
export function reposUnder(dir, depth, isRepo) {
  if (depth === 0) return []
  /** @type {string[]} */
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  return names
    .filter((name) => !name.startsWith(".") && name !== "node_modules")
    .map((name) => join(dir, name))
    .filter((path) => {
      try {
        return statSync(path).isDirectory()
      } catch {
        return false
      }
    })
    .flatMap((path) => (isRepo(path) ? [path] : reposUnder(path, depth - 1, isRepo)))
}

/**
 * Tracked plus untracked-but-not-ignored files that currently exist in the working tree.
 * @param {string} root
 */
export function listFiles(root) {
  const files = splitNul(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root))
  return [...new Set(files)].filter((f) => existsSync(join(root, f)))
}

/** Untracked, non-ignored files in the working tree. @param {string} root */
export function untrackedFiles(root) {
  return splitNul(git(["ls-files", "-z", "--others", "--exclude-standard"], root))
}

/** Returns the commit SHA of `HEAD`, or null if the repository has an unborn `HEAD` (no commits yet). @param {string} root */
export function resolveHead(root) {
  try {
    return git(["rev-parse", "--verify", "HEAD"], root).trim() || null
  } catch {
    return null
  }
}

/**
 * Merge base between `ref` and `HEAD`.
 * @param {string} root @param {string} ref
 */
export function mergeBase(root, ref) {
  return git(["merge-base", ref, "HEAD"], root).trim()
}

/** Working tree files changed since the merge base with `ref`, plus untracked files. @param {string} root @param {string} ref */
export function changedFiles(root, ref) {
  const base = mergeBase(root, ref)
  const changed = splitNul(git(["diff", "-z", "--name-only", base], root))
  const untracked = untrackedFiles(root)
  return [...new Set([...changed, ...untracked])]
}

/** @param {string} root @param {string} commit @param {string} dir */
export function filesAt(root, commit, dir) {
  return splitNul(git(["ls-tree", "-z", "--name-only", commit, `${dir}/`], root))
}

/** @param {string} root @param {string} commit @param {string} path */
export function showAt(root, commit, path) {
  return git(["show", `${commit}:${path}`], root)
}

/**
 * Runs `git grep` over tracked working-tree files using POSIX ERE, skipping binary files natively.
 * Returns null if `git grep` cannot run (e.g. outside a git repo), or the list of matched lines.
 * @param {string} root @param {string} posixPattern
 * @returns {{ file: string, line: number, content: string }[] | null}
 */
export function gitGrep(root, posixPattern) {
  let out
  try {
    out = execFileSync(
      "git",
      ["-c", "core.quotepath=false", "grep", "-n", "-I", "-E", "-z", "--", posixPattern],
      {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      },
    )
  } catch (e) {
    const status = /** @type {{ status?: number }} */ (e).status
    if (status === 1) return []
    return null
  }
  /** @type {{ file: string, line: number, content: string }[]} */
  const hits = []
  for (const raw of out.split("\n")) {
    if (!raw) continue
    const first = raw.indexOf("\0")
    if (first < 0) continue
    const second = raw.indexOf("\0", first + 1)
    if (second < 0) continue
    const file = raw.slice(0, first)
    const line = Number(raw.slice(first + 1, second))
    const content = raw.slice(second + 1).replace(/\r$/, "")
    if (file && Number.isInteger(line) && line > 0) hits.push({ file, line, content })
  }
  return hits
}
