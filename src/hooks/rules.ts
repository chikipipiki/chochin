// Generalized two-pass `.claude/rules` + `.agents/rules` path-scoped matcher with mirror deduplication.
import { createHash } from "node:crypto"
import { readdirSync, realpathSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { parseFrontmatter, readTextFile } from "../core/fs.ts"
import { toPosix } from "../core/paths.ts"
import { seen, type PendingItem } from "./state.ts"

export const RULES_SOURCE_ID = "rules"
export const CLAUDE_RULES_DIR = ".claude/rules"
const AGENTS_RULES_DIR = ".agents/rules"
const RULE_DIRS: readonly string[] = [CLAUDE_RULES_DIR, AGENTS_RULES_DIR]

interface ScopedRule {
  root: string
  dir: string
  path: string
  realPath: string
  body: string
  /** A one-line name for the compact briefing: its first heading or its `description` ("" without either). */
  title: string
  bodyHash: string
  isMatch: (root: string, rel: string) => boolean
}

const TITLE_MAX = 120

/** A rule's one-line name: its first Markdown heading, else its frontmatter `description`, else "". */
function ruleTitle(body: string, fm: Record<string, unknown>): string {
  const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/m.exec(body)?.[1]
  const description = typeof fm.description === "string" ? fm.description : ""
  const title = (heading ?? description).trim().replace(/\s+/g, " ")
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title
}

export interface RuleMatchOptions {
  shown?: ReadonlySet<string>
  nativeRuleDirs?: readonly string[]
  /** The files the harness loaded `nativeRuleDirs` for; left out, all of them. A native rule matching none is told. */
  nativeFor?: readonly string[]
  /**
   * The files were seen in part (a shell read, a content search): each rule is told compact, as its path and title,
   * under its own key, so a later direct read still tells the full text once.
   */
  brief?: boolean
}

export interface RuleMatchResult {
  items: PendingItem[]
  silentShownKeys: string[]
}

/**
 * Splits a comma-separated glob string at brace-depth 0 so `**\/*.{ts,tsx}, src/**\/*.js` stays intact.
 */
export function splitGlobs(raw: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === "{") depth++
    else if (ch === "}" && depth > 0) depth--
    else if (ch === "," && depth === 0) {
      parts.push(raw.slice(start, i))
      start = i + 1
    }
  }
  parts.push(raw.slice(start))
  return parts.map((s) => s.trim()).filter(Boolean)
}

function extractGlobs(dir: string, fm: Record<string, unknown>): string[] {
  if (dir === CLAUDE_RULES_DIR) {
    // `paths`: a YAML list or a comma-separated string.
    const raw = fm.paths
    if (typeof raw === "string") return splitGlobs(raw)
    if (!Array.isArray(raw)) return []
    return raw
      .filter((p): p is string => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean)
  }
  if (dir === AGENTS_RULES_DIR) {
    if (fm.trigger !== "glob") return []
    // agy accepts `glob` as well as `globs`.
    const raw = fm.globs ?? fm.glob
    if (typeof raw === "string") return splitGlobs(raw)
    if (Array.isArray(raw)) {
      return raw.filter((p): p is string => typeof p === "string").flatMap((p) => splitGlobs(p))
    }
    return []
  }
  return []
}

/**
 * A rule's matcher with ordered negation (`!pattern`, excluding negated extglobs `!(...)`), where the last matching
 * rule wins. `.claude/rules` globs read as gitignore's: a pattern with no `/` matches a file's name at any depth
 * (`*.md`), and a leading `/` anchors one to the base (matched against `/<rel>` or the POSIX absolute path). Relative
 * patterns match only `rel` so ancestor directories of `root` cannot match or exclude files in the repo.
 */
function ruleMatcher(dir: string, globs: readonly string[]): (root: string, rel: string) => boolean {
  const compiled = globs.flatMap((raw) => {
    const negated = raw.startsWith("!") && !raw.startsWith("!(")
    const pattern = negated ? raw.slice(1) : raw
    if (!pattern) return []
    const anchored = pattern.startsWith("/")
    const winAbs = /^[A-Za-z]:\//.test(pattern)
    const match = picomatch(pattern, {
      dot: true,
      basename: dir === CLAUDE_RULES_DIR && !pattern.includes("/"),
      nonegate: true,
    })
    return [{ negated, anchored, winAbs, match }]
  })
  return (root, rel) => {
    const rooted = `/${rel}`
    const posixAbs = toPosix(join(root, rel))
    let matched = false
    for (const rule of compiled) {
      const hit = rule.anchored
        ? rule.match(rooted) || rule.match(posixAbs)
        : rule.winAbs
          ? rule.match(posixAbs)
          : rule.match(rel)
      if (hit) matched = !rule.negated
    }
    return matched
  }
}

function walkMarkdownFiles(dir: string, prefix = ""): string[] {
  const out: string[] = []
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        out.push(...walkMarkdownFiles(join(dir, entry.name), rel))
      } else if ((entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(".md")) {
        out.push(rel)
      }
    }
  } catch {
    return out
  }
  return out
}

/**
 * Loads all valid path-scoped rules from `.claude/rules` and `.agents/rules` in `root`.
 * Per-file errors are isolated so one malformed rule never breaks ADR briefings.
 */
function loadScopedRules(root: string): ScopedRule[] {
  const rules: ScopedRule[] = []

  for (const dir of RULE_DIRS) {
    const baseDir = join(root, dir)
    const files = walkMarkdownFiles(baseDir).sort()

    for (const file of files) {
      try {
        const abs = join(baseDir, file)
        const text = readTextFile(abs)
        if (text === null) continue
        const { frontmatterRaw, body: rawBody, doc, data } = parseFrontmatter(text)
        if (frontmatterRaw === null || !doc || doc.errors.length > 0) continue
        const globs = extractGlobs(dir, data)
        if (globs.length === 0) continue
        const body = rawBody.trim()
        if (!body) continue
        const isMatch = ruleMatcher(dir, globs)
        const bodyHash = createHash("sha256").update(body).digest("hex").slice(0, 16)
        const realPath = realpathSync.native(abs)
        rules.push({
          root,
          dir,
          path: `${dir}/${file}`,
          realPath,
          body,
          title: ruleTitle(body, data),
          bodyHash,
          isMatch,
        })
      } catch {
        // Isolate malformed rule files so one broken rule never blocks ADR briefings.
      }
    }
  }

  return rules
}

/** Mirror-dedupe state key for a scoped rule. */
function ruleKey(rule: ScopedRule): string {
  return seen(rule.root, `rule:${rule.bodyHash}`)
}

/** Canonical realpath state key for a scoped rule. */
function ruleRealpathKey(rule: ScopedRule): string {
  return seen(rule.root, `rulepath:${rule.realPath}`)
}

/**
 * State keys marking that the harness loaded a rule itself (by body hash and by realpath). They stay through a
 * compaction, after which Claude Code restores the rules it had loaded (`isNativeRuleKey`).
 */
function nativeKeys(rule: ScopedRule): [string, string] {
  return [seen(rule.root, `rulenative:${rule.bodyHash}`), seen(rule.root, `rulenativepath:${rule.realPath}`)]
}

/** Whether `key` marks a rule the harness loaded itself. */
export function isNativeRuleKey(key: string): boolean {
  const k = key.slice(key.indexOf("\0") + 1)
  return k.startsWith("rulenative:") || k.startsWith("rulenativepath:")
}

/** State key of a rule's compact line (path and title): marked by either form, so neither repeats the other. */
function ruleBriefKey(rule: ScopedRule): string {
  return seen(rule.root, `rulebrief:${rule.bodyHash}`)
}

/**
 * Two-pass scoped rule matcher:
 * - Pass 1 (`nativeRuleDirs`, for the `nativeFor` files): collects the native keys of rules the harness loaded itself.
 * - Pass 2 (every other matching rule): returns unseen ones as `PendingItem`s owned by `RULES_SOURCE_ID`.
 */
export function matchScopedRules(
  root: string,
  rels: readonly string[],
  opts: RuleMatchOptions = {},
): RuleMatchResult {
  if (rels.length === 0) return { items: [], silentShownKeys: [] }
  const seenSet = new Set(opts.shown ?? [])
  const nativeDirs = new Set(opts.nativeRuleDirs ?? [])
  const nativeFor = opts.nativeFor ?? rels
  const matching = loadScopedRules(root).filter((rule) => rels.some((rel) => rule.isMatch(root, rel)))
  const native = (rule: ScopedRule): boolean =>
    nativeDirs.has(rule.dir) && nativeFor.some((rel) => rule.isMatch(root, rel))

  const silentShownKeys: string[] = []
  for (const rule of matching) {
    if (!native(rule)) continue
    for (const key of nativeKeys(rule)) {
      if (seenSet.has(key)) continue
      seenSet.add(key)
      silentShownKeys.push(key)
    }
  }

  const items: PendingItem[] = []
  for (const rule of matching) {
    if (native(rule)) continue
    const bk = ruleKey(rule)
    const pk = ruleRealpathKey(rule)
    const ck = ruleBriefKey(rule)
    // A rule already told in full, or loaded by the harness, is not told again in either form; one told compact is
    // told compact once.
    if ([bk, pk, ...nativeKeys(rule)].some((k) => seenSet.has(k))) continue
    if (opts.brief) {
      if (seenSet.has(ck)) continue
      seenSet.add(ck)
      items.push({ sourceId: RULES_SOURCE_ID, keys: [ck], data: { file: rule.path, title: rule.title, brief: true } })
      continue
    }
    seenSet.add(bk)
    seenSet.add(pk)
    // The full text marks the compact key once rendered, so a later shell read adds no compact line; it keeps the
    // compact key off its own keys, so a compact line queued or told earlier does not hold it back.
    items.push({
      sourceId: RULES_SOURCE_ID,
      keys: [bk, pk],
      marks: [ck],
      data: { file: rule.path, title: rule.title, body: rule.body },
    })
  }

  return { items, silentShownKeys }
}
