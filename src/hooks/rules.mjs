// @ts-check
// Generalized two-pass `.claude/rules` + `.agents/rules` path-scoped matcher with mirror deduplication.
import { createHash } from "node:crypto"
import { readdirSync, readFileSync, realpathSync } from "node:fs"
import { join, sep } from "node:path"
import picomatch from "picomatch"
import { parseDocument } from "yaml"
import { seen } from "./session.mjs"

export const CLAUDE_RULES_DIR = ".claude/rules"
export const AGENTS_RULES_DIR = ".agents/rules"

/**
 * @typedef {{
 *   root: string,
 *   dir: string,
 *   path: string,
 *   realPath: string,
 *   body: string,
 *   bodyHash: string,
 *   isMatch: (path: string) => boolean,
 * }} ScopedRule
 */

/**
 * Splits a comma-separated glob string at brace-depth 0 so `**\/*.{ts,tsx}, src/**\/*.js` stays intact.
 * @param {string} raw
 * @returns {string[]}
 */
export function splitGlobs(raw) {
  /** @type {string[]} */
  const parts = []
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

/**
 * Extracts normalized glob strings from frontmatter based on the rule directory format.
 * @param {string} dir @param {Record<string, unknown>} fm @returns {string[]}
 */
function extractGlobs(dir, fm) {
  if (dir === CLAUDE_RULES_DIR) {
    const raw = fm.paths
    const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : []
    return list
      .filter((p) => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean)
  }
  if (dir === AGENTS_RULES_DIR) {
    if (fm.trigger !== "glob") return []
    const raw = fm.globs
    if (typeof raw === "string") return splitGlobs(raw)
    if (Array.isArray(raw)) {
      return raw
        .filter((p) => typeof p === "string")
        .flatMap((p) => splitGlobs(p))
    }
    return []
  }
  return []
}

/**
 * Loads all valid path-scoped rules from `.claude/rules` and `.agents/rules` in `root`.
 * Per-file errors are isolated so one malformed rule never breaks ADR briefings.
 * @param {string} root
 * @returns {ScopedRule[]}
 */
export function loadScopedRules(root) {
  /** @type {ScopedRule[]} */
  const rules = []

  for (const dir of [CLAUDE_RULES_DIR, AGENTS_RULES_DIR]) {
    const baseDir = join(root, dir)
    /** @type {string[]} */
    let files
    try {
      files = readdirSync(baseDir, { recursive: true, encoding: "utf8" })
        .filter((f) => f.endsWith(".md"))
        .map((f) => f.split(sep).join("/"))
        .sort()
    } catch {
      continue
    }

    for (const file of files) {
      try {
        const abs = join(baseDir, file)
        const text = readFileSync(abs, "utf8").replace(/\r\n/g, "\n")
        const fmMatch = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(text)
        if (!fmMatch) continue
        const doc = parseDocument(fmMatch[1] ?? "")
        if (doc.errors.length > 0) continue
        const data = doc.toJS()
        if (!data || typeof data !== "object" || Array.isArray(data)) continue
        const globs = extractGlobs(dir, /** @type {Record<string, unknown>} */ (data))
        if (globs.length === 0) continue
        const body = text.slice(fmMatch[0].length).trim()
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
        // Isolate malformed YAML, invalid glob patterns, or unreadable files.
      }
    }
  }

  return rules
}

/** Mirror-dedupe state key for a scoped rule (based on stripped, LF-normalized, trimmed body). @param {ScopedRule} rule */
export function ruleKey(rule) {
  return seen(rule.root, `rule:${rule.bodyHash}`)
}

/** Canonical realpath state key for a scoped rule. @param {ScopedRule} rule */
export function ruleRealpathKey(rule) {
  return seen(rule.root, `rulepath:${rule.realPath}`)
}

/** @param {ScopedRule} rule @param {string} root @param {string} rel */
function matchesRel(rule, root, rel) {
  if (rule.isMatch(rel)) return true
  const posixAbs = join(root, rel).split("\\").join("/")
  return rule.isMatch(posixAbs)
}

/**
 * Two-pass scoped rule matcher:
 * - Pass 1 (`nativeRuleDirs`): collects body-hash and realpath keys for matching rules the harness loads
 *   natively, so they are marked directly in `state.shown` and never emitted.
 * - Pass 2 (all other dirs): returns matching rules not already in `shown` (or Pass 1) as `PendingItem`s.
 *
 * @param {string} root
 * @param {string[]} rels
 * @param {{ shown?: Set<string>, nativeRuleDirs?: string[] }} [opts]
 * @returns {{ items: import("./session.mjs").PendingItem[], silentShownKeys: string[] }}
 */
export function matchScopedRules(root, rels, opts = {}) {
  if (rels.length === 0) return { items: [], silentShownKeys: [] }
  const seenSet = new Set(opts.shown ?? [])
  const nativeDirs = new Set(opts.nativeRuleDirs ?? [])
  const matching = loadScopedRules(root).filter((rule) => rels.some((rel) => matchesRel(rule, root, rel)))

  /** @type {string[]} */
  const silentShownKeys = []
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

  /** @type {import("./session.mjs").PendingItem[]} */
  const items = []
  for (const rule of matching) {
    if (nativeDirs.has(rule.dir)) continue
    const bk = ruleKey(rule)
    const pk = ruleRealpathKey(rule)
    if (seenSet.has(bk) || seenSet.has(pk)) continue
    seenSet.add(bk)
    seenSet.add(pk)
    items.push({
      key: bk,
      kind: "rule",
      root,
      file: rule.path,
      body: rule.body,
      realpathKey: pk,
    })
  }

  return { items, silentShownKeys }
}
