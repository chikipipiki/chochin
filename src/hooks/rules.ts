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
  bodyHash: string
  isMatch: (path: string) => boolean
}

export interface RuleMatchOptions {
  shown?: ReadonlySet<string>
  nativeRuleDirs?: readonly string[]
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
    const raw = fm.paths
    const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : []
    return list
      .filter((p): p is string => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean)
  }
  if (dir === AGENTS_RULES_DIR) {
    if (fm.trigger !== "glob") return []
    const raw = fm.globs
    if (typeof raw === "string") return splitGlobs(raw)
    if (Array.isArray(raw)) {
      return raw.filter((p): p is string => typeof p === "string").flatMap((p) => splitGlobs(p))
    }
    return []
  }
  return []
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
        const isMatch = picomatch(globs, { dot: true })
        const bodyHash = createHash("sha256").update(body).digest("hex").slice(0, 16)
        const realPath = realpathSync.native(abs)
        rules.push({
          root,
          dir,
          path: `${dir}/${file}`,
          realPath,
          body,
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

function matchesRel(rule: ScopedRule, root: string, rel: string): boolean {
  if (rule.isMatch(rel)) return true
  if (rule.isMatch(`/${rel}`)) return true
  const posixAbs = toPosix(join(root, rel))
  return rule.isMatch(posixAbs)
}

/**
 * Two-pass scoped rule matcher:
 * - Pass 1 (`nativeRuleDirs`): collects body-hash & realpath keys for rules loaded natively by the harness.
 * - Pass 2 (all other dirs): returns unseen matching rules as `PendingItem`s owned by `RULES_SOURCE_ID`.
 */
export function matchScopedRules(
  root: string,
  rels: readonly string[],
  opts: RuleMatchOptions = {},
): RuleMatchResult {
  if (rels.length === 0) return { items: [], silentShownKeys: [] }
  const seenSet = new Set(opts.shown ?? [])
  const nativeDirs = new Set(opts.nativeRuleDirs ?? [])
  const matching = loadScopedRules(root).filter((rule) => rels.some((rel) => matchesRel(rule, root, rel)))

  const silentShownKeys: string[] = []
  for (const rule of matching) {
    if (!nativeDirs.has(rule.dir)) continue
    const bk = ruleKey(rule)
    const pk = ruleRealpathKey(rule)
    if (!seenSet.has(bk)) {
      seenSet.add(bk)
      silentShownKeys.push(bk)
    }
    if (!seenSet.has(pk)) {
      seenSet.add(pk)
      silentShownKeys.push(pk)
    }
  }

  const items: PendingItem[] = []
  for (const rule of matching) {
    if (nativeDirs.has(rule.dir)) continue
    const bk = ruleKey(rule)
    const pk = ruleRealpathKey(rule)
    if (seenSet.has(bk) || seenSet.has(pk)) continue
    seenSet.add(bk)
    seenSet.add(pk)
    items.push({
      sourceId: RULES_SOURCE_ID,
      keys: [bk, pk],
      data: { file: rule.path, body: rule.body },
    })
  }

  return { items, silentShownKeys }
}
