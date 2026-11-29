// @ts-check
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { isAbsolute, join, relative, resolve } from "node:path"
import { parseDocument } from "yaml"
import { CliError } from "./errors.mjs"
import { repoRoot } from "./git.mjs"
import { existingDir, isWithinRoot, normalizeRepoPath, resolveRealPath, toPosix } from "./paths.mjs"

export const CONFIG_FILE = ".chochin.yaml"
export const DEFAULT_RECORDS = "docs/chochin/adr"
export const DEFAULT_TAGS = "docs/chochin/tags.yaml"

/**
 * @typedef {{ rule: string | null, maxLines: number, near: number, whyTag: string, exempt: string[] }} Comments
 * @typedef {{ records: string, tags: string, marker: string, comments: Comments | null, skip: string[] }} Config
 */

/** Default comment-check settings; a repo's `comments:` block overrides each field. @type {Comments} */
export const COMMENT_DEFAULTS = { rule: null, maxLines: 2, near: 13, whyTag: "WHY:", exempt: [] }

/** @type {Config} */
const DEFAULTS = {
  records: DEFAULT_RECORDS,
  tags: DEFAULT_TAGS,
  marker: "ADR",
  comments: null,
  skip: [],
}

/** @type {Map<string, { mtimeMs: number, size: number, result: { config: Config, errors: string[] } }>} */
const cache = new Map()

/** Clears cached config entries. */
export function clearConfigCache() {
  cache.clear()
}

/** The git root holding `dir` when it opted in with `.chochin.yaml`, otherwise null. @param {string} dir */
export function findRoot(dir) {
  let root
  try {
    root = repoRoot(dir)
  } catch {
    return null
  }
  return existsSync(join(root, CONFIG_FILE)) ? root : null
}

/**
 * The opted-in repo a path belongs to and its normalized repo-relative path (`""` for the root itself), or null.
 * @param {string} cwd @param {string} path
 */
export function locate(cwd, path) {
  const abs = resolve(cwd, path)
  let near = null
  try {
    near = existsSync(abs) && statSync(abs).isDirectory() ? abs : existingDir(abs)
  } catch {
    near = existingDir(abs)
  }
  if (!near || !existsSync(near)) return null
  let dir
  try {
    dir = realpathSync.native(near)
  } catch {
    return null
  }
  const real = resolveRealPath(abs)
  if (!real) return null
  const root = findRoot(dir)
  if (!root) return null
  const rel = relative(root, real)
  if (!isWithinRoot(rel)) return null
  return { root, rel: toPosix(rel) }
}

/** @param {unknown} value */
function isRepoPath(value) {
  if (typeof value !== "string") return false
  const normalized = normalizeRepoPath(value)
  return normalized !== "" && !isAbsolute(normalized) && !normalized.split("/").includes("..")
}

const COMMENT_KEYS = ["rule", "max-lines", "near", "why-tag", "exempt"]

/** @param {unknown} value @param {number} min */
const isInt = (value, min) => Number.isInteger(value) && /** @type {number} */ (value) >= min

/**
 * Parses the `comments:` block with defaults filled in; an empty `comments:` enables the check with defaults.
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
      else {
        const rel = normalizeRepoPath(/** @type {string} */ (v))
        if (!existsSync(join(root, rel))) e(`${rel} doesn't exist`)
        else comments.rule = rel
      }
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
      if (Array.isArray(v) && v.every((p) => typeof p === "string" && p.trim() !== "")) {
        comments.exempt = v.map((p) => p.trim())
      } else e("must be a list of comment starts")
    } else errors.push(`unknown setting comments.${key}; expected one of: ${COMMENT_KEYS.join(", ")}`)
  }
  return comments
}

/**
 * Reads `.chochin.yaml` with defaults filled in and any schema errors collected.
 * Cached by canonical root and invalidated automatically when the file's mtime or size changes.
 * @param {string} root
 */
export function readConfig(root) {
  let key = root
  try {
    key = realpathSync.native(root)
  } catch {}
  const cfgPath = join(key, CONFIG_FILE)
  const st = statSync(cfgPath)
  const hit = cache.get(key)
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.result

  /** @type {string[]} */
  const errors = []
  /** @type {Config} */
  const cfg = { ...DEFAULTS }
  let recordsOverridden = false
  let tagsOverridden = false

  const doc = parseDocument(readFileSync(cfgPath, "utf8"))
  const raw = doc.errors.length > 0 ? null : doc.toJS()
  if (doc.errors.length > 0) errors.push(doc.errors[0].message.split("\n")[0])
  else if (raw !== null && (typeof raw !== "object" || Array.isArray(raw))) errors.push("must be a map of settings")
  else {
    for (const [setting, value] of Object.entries(raw ?? {})) {
      if (setting === "records") {
        if (isRepoPath(value)) {
          cfg.records = normalizeRepoPath(/** @type {string} */ (value)).replace(/\/+$/, "")
          recordsOverridden = true
        } else errors.push("records must be a path inside the repo")
      } else if (setting === "tags") {
        if (isRepoPath(value) && !String(value).trim().endsWith("/")) {
          cfg.tags = normalizeRepoPath(/** @type {string} */ (value))
          tagsOverridden = true
        } else errors.push("tags must be a file path inside the repo")
      } else if (setting === "marker") {
        if (typeof value === "string" && /^[^\s:]+$/.test(value)) cfg.marker = value
        else errors.push("marker must be one word with no colon, like ADR")
      } else if (setting === "comments") {
        cfg.comments = readComments(key, value, errors)
      } else if (setting === "skip") {
        if (Array.isArray(value) && value.every(isRepoPath)) {
          cfg.skip = value.map((p) => normalizeRepoPath(p))
        } else errors.push("skip must be a list of paths inside the repo")
      } else {
        errors.push(`unknown setting ${setting}; expected one of: ${Object.keys(DEFAULTS).join(", ")}`)
      }
    }
  }

  if (recordsOverridden && !tagsOverridden) {
    cfg.tags = `${cfg.records}/tags.yaml`
  }

  const result = { config: cfg, errors }
  cache.set(key, { mtimeMs: st.mtimeMs, size: st.size, result })
  return result
}

/** @param {string} root @returns {Config} */
export function config(root) {
  const { config: cfg, errors } = readConfig(root)
  if (errors.length > 0) throw new CliError(errors.map((e) => `${CONFIG_FILE}: ${e}`).join("\n"), 1)
  return cfg
}

/** Repo-relative directory holding ADR `.md` files. @param {string} root */
export const recordDir = (root) => config(root).records

/** Repo-relative path to the tag vocabulary YAML file. @param {string} root */
export const tagsFile = (root) => config(root).tags

/** The repo's comment settings, or defaults when `comments:` is omitted. @param {string} root */
export function commentSettings(root) {
  return config(root).comments ?? COMMENT_DEFAULTS
}

/**
 * Whether chochin skips a repo-relative file for marker and comment scanning.
 * @param {string} root @param {string} file
 */
export function isSkipped(root, file) {
  const rel = normalizeRepoPath(file)
  if (rel === CONFIG_FILE) return true
  return config(root).skip.some((entry) => {
    const clean = entry.endsWith("/") ? entry.slice(0, -1) : entry
    return rel === clean || rel.startsWith(`${clean}/`)
  })
}
