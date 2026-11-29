// @ts-check
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs"
import { join } from "node:path"

export class CliError extends Error {
  /** @param {string} message @param {number} code */
  constructor(message, code) {
    super(message)
    this.code = code
  }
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
 * In the platform's own form, as Node's paths are: on Windows git prints `C:/Users/...`, where Node's
 * paths have backslashes and can hold 8.3 short names (`RUNNER~1`) that only the native realpath expands.
 * @param {string} cwd
 */
export function repoRoot(cwd) {
  return realpathSync.native(git(["rev-parse", "--show-toplevel"], cwd).trim())
}

/**
 * The directories below `dir`, up to `depth` levels down, that `isRepo` accepts, so a context repo's
 * `repos/<name>` are found; it doesn't look inside one it accepts, nor in dot-folders or node_modules.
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
 * Tracked plus untracked-but-not-ignored files that exist in the working tree, so a file that is new
 * and not yet committed counts the same as a committed one.
 * @param {string} root
 */
export function listFiles(root) {
  const files = splitNul(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root))
  return [...new Set(files)].filter((f) => existsSync(join(root, f)))
}

/**
 * Comparisons run against the merge base, not the ref's tip, so a branch that is behind its base
 * doesn't see the base's newer commits as its own changes.
 * @param {string} root @param {string} ref
 */
export function mergeBase(root, ref) {
  return git(["merge-base", ref, "HEAD"], root).trim()
}

/** Working tree against the merge base with `ref`, plus untracked files. @param {string} root @param {string} ref */
export function changedFiles(root, ref) {
  const base = mergeBase(root, ref)
  const changed = splitNul(git(["diff", "-z", "--name-only", base], root))
  const untracked = splitNul(git(["ls-files", "-z", "--others", "--exclude-standard"], root))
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
