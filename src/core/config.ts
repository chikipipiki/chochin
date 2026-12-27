import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { isAbsolute, join, relative } from "node:path"
import picomatch from "picomatch"
import { CliError } from "./errors.ts"
import { parseYaml } from "./fs.ts"
import { repoRoot } from "./git.ts"
import { existingDir, isWithinRoot, normalizeRepoPath, resolveFrom, resolveRealPath, toPosix } from "./paths.ts"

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

export type BroadOnRead = "all" | "keywords" | "skip"

export interface BriefingConfig {
  broadFiles: number
  broadOnRead: BroadOnRead
  massChange: number
}

export interface ChochinConfig {
  records: string
  tags: string
  marker: string
  comments: CommentsConfig | null
  skip: string[]
  briefing: BriefingConfig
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

/** Default briefing settings; a repo's `briefing:` block overrides each field. */
export const BRIEFING_DEFAULTS: BriefingConfig = {
  broadFiles: 30,
  broadOnRead: "all",
  massChange: 30,
}

const DEFAULTS: ChochinConfig = {
  records: DEFAULT_RECORDS,
  tags: DEFAULT_TAGS,
  marker: "ADR",
  comments: null,
  skip: [],
  briefing: BRIEFING_DEFAULTS,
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
export function locate(cwd: string | null | undefined, path: string): LocatedPath | null {
  const abs = resolveFrom(cwd, path)
  if (!abs) return null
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
  if (normalized === "" || isAbsolute(normalized)) return false
  const stripped = normalized.replace(/\/+$/, "")
  if (stripped === "") return false
  const segments = stripped.split("/")
  return !segments.some((seg) => seg === "" || seg === "." || seg === "..")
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

const BRIEFING_KEYS = ["broad-files", "broad-on-read", "mass-change"] as const
const BROAD_ON_READ_VALUES: readonly BroadOnRead[] = ["all", "keywords", "skip"]

/** Parses the `briefing:` block with defaults filled in. */
function readBriefing(value: unknown, errors: string[]): BriefingConfig {
  const briefing: BriefingConfig = { ...BRIEFING_DEFAULTS }
  if (value === null) return briefing
  if (typeof value !== "object" || Array.isArray(value)) {
    errors.push("briefing must be a map of settings")
    return briefing
  }
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (key === "broad-files") {
      if (isInt(v, 0)) briefing.broadFiles = v
      else errors.push(`briefing.${key} must be a whole number of at least 0`)
    } else if (key === "broad-on-read") {
      if (typeof v === "string" && (BROAD_ON_READ_VALUES as readonly string[]).includes(v)) {
        briefing.broadOnRead = v as BroadOnRead
      } else {
        errors.push(`briefing.${key} must be one of: ${BROAD_ON_READ_VALUES.join(", ")}`)
      }
    } else if (key === "mass-change") {
      if (isInt(v, 1)) briefing.massChange = v
      else errors.push(`briefing.${key} must be a whole number of at least 1`)
    } else {
      errors.push(`unknown setting briefing.${key}; expected one of: ${BRIEFING_KEYS.join(", ")}`)
    }
  }
  return briefing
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
    const cfg: ChochinConfig = { ...DEFAULTS, skip: [], briefing: { ...BRIEFING_DEFAULTS } }
    let recordsOverridden = false
    let tagsOverridden = false
    let ruleErrorIndex: number | null = null

    const { doc, data: raw } = parseYaml(readFileSync(cfgPath, "utf8"))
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
        } else if (setting === "briefing") {
          cfg.briefing = readBriefing(value, errors)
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

const GLOB_CHARS = /[*?[\]{}]/
const skipMatchers = new Map<string, (path: string) => boolean>()

/** A glob `skip` entry's matcher (as `scope` matches), compiled once per entry. */
function skipMatcher(glob: string): (path: string) => boolean {
  let isMatch = skipMatchers.get(glob)
  if (!isMatch) {
    isMatch = picomatch(glob, { dot: true })
    skipMatchers.set(glob, isMatch)
  }
  return isMatch
}

/**
 * Whether chochin skips a repo-relative file given an already-loaded `skip` list. A plain entry skips that file or
 * everything under that folder; an entry with glob characters skips a file it matches, or one under a folder it
 * matches (`packages/*\/fixtures/`).
 */
export function isSkippedPath(skip: readonly string[], file: string): boolean {
  const rel = normalizeRepoPath(file)
  if (rel === CONFIG_FILE) return true
  return skip.some((entry) => {
    const clean = entry.replace(/\/+$/, "")
    if (!GLOB_CHARS.test(clean)) return rel === clean || rel.startsWith(`${clean}/`)
    const isMatch = skipMatcher(clean)
    if (isMatch(rel)) return true
    for (let at = rel.lastIndexOf("/"); at > 0; at = rel.lastIndexOf("/", at - 1)) {
      if (isMatch(rel.slice(0, at))) return true
    }
    return false
  })
}
