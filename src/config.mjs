// @ts-check
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"
import { parseDocument } from "yaml"
import { CliError, repoRoot } from "./repo.mjs"

export const CONFIG_FILE = ".chochin.yaml"
export const VENDORED = "tools/chochin.mjs"

/**
 * @typedef {{ rule: string | null, maxLines: number, near: number, whyTag: string, exempt: string[] }} Comments
 * @typedef {{ records: string, marker: string, comments: Comments | null, skip: string[] }} Config
 */

/** The comment check's defaults; a repo's `comments:` overrides each part. @type {Comments} */
export const COMMENT_DEFAULTS = { rule: null, maxLines: 2, near: 13, whyTag: "WHY:", exempt: [] }

/** @type {Config} */
const DEFAULTS = { records: "docs/adr", marker: "ADR", comments: null, skip: [] }

/** @type {Map<string, { config: Config, errors: string[] }>} */
const cache = new Map()

/** The git root holding `dir` when it opted in with a .chochin.yaml, otherwise null. @param {string} dir */
export function findRoot(dir) {
  let root
  try {
    root = repoRoot(dir)
  } catch {
    return null
  }
  return existsSync(join(root, CONFIG_FILE)) ? root : null
}

/** The nearest directory of `abs` that exists, so a file not yet written still finds its repo. @param {string} abs */
function existingDir(abs) {
  let dir = dirname(abs)
  while (!existsSync(dir)) {
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
  return dir
}

/**
 * The opted-in repo a path belongs to and its path in it ("" for the root itself), or null. It's the path's
 * own repo, not the cwd's: a session may span several repos, or work in a separate worktree.
 * @param {string} cwd @param {string} path
 */
export function locate(cwd, path) {
  const abs = resolve(cwd, path)
  const near = existsSync(abs) && statSync(abs).isDirectory() ? abs : existingDir(abs)
  if (!near || !existsSync(near)) return null
  const dir = realpathSync.native(near)
  const real = existsSync(abs) ? realpathSync.native(abs) : join(dir, relative(near, abs))
  const root = findRoot(dir)
  if (!root) return null
  const rel = relative(root, real)
  if (rel.startsWith("..") || isAbsolute(rel)) return null
  return { root, rel: rel.split("\\").join("/") }
}

/** @param {unknown} value */
function isRepoPath(value) {
  return typeof value === "string" && value !== "" && !isAbsolute(value) && !value.split("/").includes("..")
}

const COMMENT_KEYS = ["rule", "max-lines", "near", "why-tag", "exempt"]

/** @param {unknown} value @param {number} min */
const isInt = (value, min) => Number.isInteger(value) && /** @type {number} */ (value) >= min

/**
 * The `comments:` block with defaults filled in; an empty `comments:` turns the check on with them.
 * @param {string} root @param {unknown} value @param {string[]} errors @returns {Comments}
 */
function readComments(root, value, errors) {
  const comments = { ...COMMENT_DEFAULTS }
  if (value === null) return comments
  if (typeof value !== "object" || Array.isArray(value)) {
    errors.push("comments must be a map of settings")
    return comments
  }
  for (const [key, v] of Object.entries(value)) {
    const e = (/** @type {string} */ m) => errors.push(`comments.${key} ${m}`)
    if (key === "rule") {
      if (!isRepoPath(v)) e("must be a path inside the repo")
      else if (!existsSync(join(root, v))) e(`${v} doesn't exist`)
      else comments.rule = v
    } else if (key === "max-lines") {
      if (isInt(v, 1)) comments.maxLines = v
      else e("must be a whole number of at least 1")
    } else if (key === "near") {
      if (isInt(v, 0)) comments.near = v
      else e("must be a whole number of at least 0")
    } else if (key === "why-tag") {
      if (typeof v === "string" && v.trim() !== "") comments.whyTag = v.trim()
      else e("must be some text")
    } else if (key === "exempt") {
      if (Array.isArray(v) && v.every((p) => typeof p === "string" && p.trim() !== "")) comments.exempt = v.map((p) => p.trim())
      else e("must be a list of comment starts")
    } else errors.push(`unknown setting comments.${key}; expected one of: ${COMMENT_KEYS.join(", ")}`)
  }
  return comments
}

/** The config with defaults filled in, and what's wrong with the file; read once per root. @param {string} root */
export function readConfig(root) {
  const hit = cache.get(root)
  if (hit) return hit
  /** @type {string[]} */
  const errors = []
  const config = { ...DEFAULTS }
  const doc = parseDocument(readFileSync(join(root, CONFIG_FILE), "utf8"))
  const raw = doc.errors.length > 0 ? null : doc.toJS()
  if (doc.errors.length > 0) errors.push(doc.errors[0].message.split("\n")[0])
  else if (raw !== null && (typeof raw !== "object" || Array.isArray(raw))) errors.push("must be a map of settings")
  else {
    for (const [key, value] of Object.entries(raw ?? {})) {
      if (key === "records") {
        if (isRepoPath(value)) config.records = value.replace(/\/+$/, "")
        else errors.push("records must be a path inside the repo")
      } else if (key === "marker") {
        if (typeof value === "string" && /^[^\s:]+$/.test(value)) config.marker = value
        else errors.push("marker must be one word with no colon, like ADR")
      } else if (key === "comments") {
        config.comments = readComments(root, value, errors)
      } else if (key === "skip") {
        if (Array.isArray(value) && value.every(isRepoPath)) config.skip = value
        else errors.push("skip must be a list of paths inside the repo")
      } else errors.push(`unknown setting ${key}; expected one of: ${Object.keys(DEFAULTS).join(", ")}`)
    }
  }
  const result = { config, errors }
  cache.set(root, result)
  return result
}

/** @param {string} root @returns {Config} */
export function config(root) {
  const { config, errors } = readConfig(root)
  if (errors.length > 0) throw new CliError(errors.map((e) => `${CONFIG_FILE}: ${e}`).join("\n"), 1)
  return config
}

/** The repo's comment settings, or the defaults when it doesn't turn the check on. @param {string} root */
export function commentSettings(root) {
  return config(root).comments ?? COMMENT_DEFAULTS
}

/**
 * Whether chochin ignores a repo-relative file's markers and comments: chochin's own files always (the config's
 * examples and the bundled copy's code aren't the repo's), and whatever the config's `skip` covers.
 * @param {string} root @param {string} file
 */
export function isSkipped(root, file) {
  if (file === CONFIG_FILE || file === VENDORED) return true
  return config(root).skip.some((path) => file === path || file.startsWith(path.endsWith("/") ? path : `${path}/`))
}
