import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs"
import { join } from "node:path"
import { CliError } from "./errors.ts"

export interface GitGrepMatch {
  file: string
  line: number
  content: string
}

const rootCache = new Map<string, string>()

function getErrorField(err: unknown, key: string): unknown {
  if (typeof err === "object" && err !== null && key in err) {
    return (err as Record<string, unknown>)[key]
  }
  return undefined
}

/**
 * Options every git call runs with: `core.fsmonitor` names a command git would run from the repo's own config, and
 * hooks call git in any opted-in repo a path or command names; `--no-optional-locks` keeps read-only calls (`status`)
 * from taking `index.lock` to refresh the index, which would fail another git command running at the same time.
 */
const SAFE_CONFIG = ["--no-optional-locks", "-c", "core.fsmonitor=false"]

export function git(args: string[], cwd: string): string {
  try {
    return execFileSync("git", [...SAFE_CONFIG, ...args], {
      cwd,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (e: unknown) {
    const rawStderr = getErrorField(e, "stderr")
    const stderr = typeof rawStderr === "string" ? rawStderr.trim() : ""
    throw new CliError(`git ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`, 1)
  }
}

/**
 * Of `rels` (repo-relative), those git ignores in `root`: one `git check-ignore --stdin` call. A tracked file is never
 * ignored. Throws when git fails.
 */
export function ignoredPaths(root: string, rels: readonly string[]): Set<string> {
  if (rels.length === 0) return new Set()
  try {
    const out = execFileSync("git", [...SAFE_CONFIG, "check-ignore", "-z", "--stdin"], {
      cwd: root,
      encoding: "utf8",
      input: `${rels.join("\0")}\0`,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"],
    })
    return new Set(splitNul(out))
  } catch (e: unknown) {
    // Exit 1: none of them is ignored.
    if (getErrorField(e, "status") === 1) return new Set()
    const rawStderr = getErrorField(e, "stderr")
    const stderr = typeof rawStderr === "string" ? rawStderr.trim() : ""
    throw new CliError(`git check-ignore failed${stderr ? `: ${stderr}` : ""}`, 1)
  }
}

function splitNul(out: string): string[] {
  return out.split("\0").filter(Boolean)
}

/**
 * Canonical native git toplevel for `cwd`, memoized per canonical directory.
 */
export function repoRoot(cwd: string): string {
  let key = cwd
  try {
    key = realpathSync.native(cwd)
  } catch {
    // keep original cwd if realpath fails
  }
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
 */
export function reposUnder(dir: string, depth: number, isRepo: (path: string) => boolean): string[] {
  if (depth === 0) return []
  let names: string[]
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
 */
export function listFiles(root: string): string[] {
  const files = splitNul(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root))
  return [...new Set(files)].filter((f) => existsSync(join(root, f)))
}

/** Untracked, non-ignored files in the working tree. */
export function untrackedFiles(root: string): string[] {
  return splitNul(git(["ls-files", "-z", "--others", "--exclude-standard"], root))
}

/** Returns the commit SHA of `HEAD`, or null if the repository has an unborn `HEAD` (no commits yet). */
export function resolveHead(root: string): string | null {
  try {
    return git(["rev-parse", "--verify", "HEAD"], root).trim() || null
  } catch {
    return null
  }
}

/** Merge base between `ref` and `HEAD`. */
export function mergeBase(root: string, ref: string): string {
  return git(["merge-base", ref, "HEAD"], root).trim()
}

/** Working tree files changed since the merge base with `ref`, plus untracked files. */
export function changedFiles(root: string, ref: string): string[] {
  const base = mergeBase(root, ref)
  const changed = splitNul(git(["diff", "-z", "--name-only", base], root))
  const untracked = untrackedFiles(root)
  return [...new Set([...changed, ...untracked])]
}

export function filesAt(root: string, commit: string, dir: string): string[] {
  return splitNul(git(["ls-tree", "-z", "--name-only", commit, `${dir}/`], root))
}

export function showAt(root: string, commit: string, path: string): string {
  return git(["show", `${commit}:${path}`], root)
}

/**
 * Runs `git grep` over tracked working-tree files using POSIX ERE, skipping binary files natively.
 * Returns null if `git grep` cannot run (e.g. outside a git repo), or the list of matched lines.
 */
export function gitGrep(root: string, posixPattern: string): GitGrepMatch[] | null {
  let out: string
  try {
    out = execFileSync(
      "git",
      [...SAFE_CONFIG, "-c", "core.quotepath=false", "grep", "-n", "-I", "-E", "-z", "--no-color", "--no-column", "--", posixPattern],
      {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      },
    )
  } catch (e: unknown) {
    if (getErrorField(e, "status") === 1) return []
    return null
  }
  const hits: GitGrepMatch[] = []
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
