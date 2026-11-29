import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { isAbsolute, join, relative, resolve } from "node:path"
import { parseDocument } from "yaml"
import { CliError } from "./errors.ts"
import { repoRoot } from "./git.ts"
import { existingDir, isWithinRoot, normalizeRepoPath, resolveRealPath, toPosix } from "./paths.ts"

export const CONFIG_FILE = ".chochin.yaml"
export const DEFAULT_RECORDS = "docs/chochin/adr"
export const DEFAULT_TAGS = "docs/chochin/tags.yaml"

export interface CommentsConfig {
  rule: string | null
  maxLines: number
  near: number
  whyTag: string
  exempt: string[]
}

export interface ChochinConfig {
  records: string
  tags: string
  marker: string
  comments: CommentsConfig | null
  skip: string[]
}

export interface ConfigResult {
  config: ChochinConfig
  errors: string[]
}

export interface LocatedPath {
  root: string
  rel: string
}

/** Default comment-check settings; a repo's `comments:` block overrides each field. */
export const COMMENT_DEFAULTS: CommentsConfig = {
  rule: null,
  maxLines: 2,
  near: 13,
  whyTag: "WHY:",
  exempt: [],
}

const DEFAULTS: ChochinConfig = {
  records: DEFAULT_RECORDS,
  tags: DEFAULT_TAGS,
  marker: "ADR",
  comments: null,
  skip: [],
}

interface CacheEntry {
  mtimeMs: number
  size: number
  config: ChochinConfig
  errors: readonly string[]
  ruleErrorIndex: number | null
}

const cache = new Map<string, CacheEntry>()

/** The git root holding `dir` when it opted in with `.chochin.yaml`, otherwise null. */
export function findRoot(dir: string): string | null {
  let root: string
  try {
    root = repoRoot(dir)
  } catch {
    return null
  }
  return existsSync(join(root, CONFIG_FILE)) ? root : null
}

/**
 * The opted-in repo a path belongs to and its normalized repo-relative path (`""` for the root itself), or null.
 */
export function locate(cwd: string, path: string): LocatedPath | null {
  const abs = resolve(cwd, path)
  const real = resolveRealPath(abs)
  if (!real) return null
  let dir: string | null = null
  try {
    dir = existsSync(real) && statSync(real).isDirectory() ? real : existingDir(real)
  } catch {
    dir = existingDir(real)
  }
  if (!dir || !existsSync(dir)) return null
  const root = findRoot(dir)
  if (!root) return null
  const rel = relative(root, real)
  if (!isWithinRoot(rel)) return null
  return { root, rel: toPosix(rel) }
}

function isRepoPath(value: unknown): value is string {
  if (typeof value !== "string") return false
  const normalized = normalizeRepoPath(value)
  const segments = normalized.split("/")
  return (
    normalized !== "" &&
    normalized !== "." &&
    !isAbsolute(normalized) &&
    !segments.includes("..") &&
    !segments.includes(".")
  )
}

const COMMENT_KEYS = ["rule", "max-lines", "near", "why-tag", "exempt"] as const

function isInt(value: unknown, min: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min
}

/**
 * Parses the `comments:` block with defaults filled in; an empty `comments:` enables the check with defaults.
 * Existence of `comments.rule` is validated fresh in `readConfig` rather than cached.
 */
function readComments(value: unknown, errors: string[]): { comments: CommentsConfig; ruleErrorIndex: number | null } {
  const comments: CommentsConfig = { ...COMMENT_DEFAULTS, exempt: [...COMMENT_DEFAULTS.exempt] }
  let ruleErrorIndex: number | null = null
  if (value === null) return { comments, ruleErrorIndex }
  if (typeof value !== "object" || Array.isArray(value)) {
    errors.push("comments must be a map of settings")
    return { comments, ruleErrorIndex }
  }
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    const e = (m: string) => errors.push(`comments.${key} ${m}`)
    if (key === "rule") {
      const normalized = isRepoPath(v) ? normalizeRepoPath(v) : ""
      if (normalized !== "" && !normalized.endsWith("/")) {
        comments.rule = normalized
        ruleErrorIndex = errors.length
      } else e("must be a file path inside the repo")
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
      if (Array.isArray(v) && v.every((p): p is string => typeof p === "string" && p.trim() !== "")) {
        comments.exempt = v.map((p) => p.trim())
      } else e("must be a list of comment starts")
    } else {
      errors.push(`unknown setting comments.${key}; expected one of: ${COMMENT_KEYS.join(", ")}`)
    }
  }
  return { comments, ruleErrorIndex }
}

/**
 * Reads `.chochin.yaml` with defaults filled in and any schema errors collected.
 * YAML parsing is cached by canonical root and invalidated when the file's mtime or size changes;
 * `comments.rule` existence on disk is checked fresh on every call.
 */
export function readConfig(root: string): ConfigResult {
  let key = root
  try {
    key = realpathSync.native(root)
  } catch {
    // keep original root if realpath fails
  }
  const cfgPath = join(key, CONFIG_FILE)
  const st = statSync(cfgPath)
  let entry = cache.get(key)
  if (!entry || entry.mtimeMs !== st.mtimeMs || entry.size !== st.size) {
    const errors: string[] = []
    const cfg: ChochinConfig = { ...DEFAULTS, skip: [] }
    let recordsOverridden = false
    let tagsOverridden = false
    let ruleErrorIndex: number | null = null

    const doc = parseDocument(readFileSync(cfgPath, "utf8"))
    const raw: unknown = doc.errors.length > 0 ? null : doc.toJS()
    if (doc.errors.length > 0) errors.push(doc.errors[0].message.split("\n")[0])
    else if (raw !== null && (typeof raw !== "object" || Array.isArray(raw))) errors.push("must be a map of settings")
    else {
      const entries = raw === null ? [] : Object.entries(raw as Record<string, unknown>)
      for (const [setting, value] of entries) {
        if (setting === "records") {
          if (isRepoPath(value)) {
            cfg.records = normalizeRepoPath(value).replace(/\/+$/, "")
            recordsOverridden = true
          } else errors.push("records must be a path inside the repo")
        } else if (setting === "tags") {
          const normalized = isRepoPath(value) ? normalizeRepoPath(value) : ""
          if (normalized !== "" && !normalized.endsWith("/")) {
            cfg.tags = normalized
            tagsOverridden = true
          } else errors.push("tags must be a file path inside the repo")
        } else if (setting === "marker") {
          if (typeof value === "string" && /^[^\s:]+$/.test(value)) cfg.marker = value
          else errors.push("marker must be one word with no colon, like ADR")
        } else if (setting === "comments") {
          const parsed = readComments(value, errors)
          cfg.comments = parsed.comments
          ruleErrorIndex = parsed.ruleErrorIndex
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

    entry = { mtimeMs: st.mtimeMs, size: st.size, config: cfg, errors, ruleErrorIndex }
    cache.set(key, entry)
  }

  const rule = entry.config.comments?.rule ?? null
  if (rule !== null) {
    let ruleError: string | null = null
    try {
      if (!statSync(join(key, rule)).isFile()) {
        ruleError = `comments.rule ${rule} must be a file`
      }
    } catch {
      ruleError = `comments.rule ${rule} doesn't exist`
    }
    if (ruleError !== null) {
      const errors = [...entry.errors]
      const at = entry.ruleErrorIndex ?? errors.length
      errors.splice(at, 0, ruleError)
      return {
        config: {
          ...entry.config,
          comments: entry.config.comments ? { ...entry.config.comments, rule: null } : null,
        },
        errors,
      }
    }
  }
  return { config: entry.config, errors: [...entry.errors] }
}

export function config(root: string): ChochinConfig {
  const { config: cfg, errors } = readConfig(root)
  if (errors.length > 0) throw new CliError(errors.map((e) => `${CONFIG_FILE}: ${e}`).join("\n"), 1)
  return cfg
}

/** Repo-relative directory holding ADR `.md` files. */
export const recordDir = (root: string): string => config(root).records

/** Repo-relative path to the tag vocabulary YAML file. */
export const tagsFile = (root: string): string => config(root).tags

/** The repo's comment settings, or defaults when `comments:` is omitted. */
export function commentSettings(root: string): CommentsConfig {
  return config(root).comments ?? COMMENT_DEFAULTS
}

/**
 * Whether chochin skips a repo-relative file given an already-loaded `skip` list.
 */
export function isSkippedPath(skip: readonly string[], file: string): boolean {
  const rel = normalizeRepoPath(file)
  if (rel === CONFIG_FILE) return true
  return skip.some((entry) => {
    const clean = entry.endsWith("/") ? entry.slice(0, -1) : entry
    return rel === clean || rel.startsWith(`${clean}/`)
  })
}

/**
 * Whether chochin skips a repo-relative file for marker and comment scanning.
 */
export function isSkipped(root: string, file: string): boolean {
  return isSkippedPath(config(root).skip, file)
}
