// @ts-check
// Generalized two-pass `.claude/rules` + `.agents/rules` path-scoped matcher with mirror deduplication.
import { createHash } from "node:crypto"
import { readdirSync, realpathSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { parseFrontmatter, readTextFile } from "../core/fs.mjs"
import { toPosix } from "../core/paths.mjs"
import { seen } from "./state.mjs"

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

/** @param {string} dir @param {Record<string, unknown>} fm @returns {string[]} */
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
      return raw.filter((p) => typeof p === "string").flatMap((p) => splitGlobs(p))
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
        .map((f) => toPosix(f))
        .sort()
    } catch {
      continue
    }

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
      } catch {}
    }
  }

  return rules
}

/** Mirror-dedupe state key for a scoped rule. @param {ScopedRule} rule */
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
  if (rule.isMatch(`/${rel}`)) return true
  const posixAbs = toPosix(join(root, rel))
  return rule.isMatch(posixAbs)
}

/**
 * Two-pass scoped rule matcher:
 * - Pass 1 (`nativeRuleDirs`): collects body-hash & realpath keys for rules loaded natively by the harness.
 * - Pass 2 (all other dirs): returns unseen matching rules as `PendingItem`s.
 * @param {string} root
 * @param {string[]} rels
 * @param {{ shown?: Set<string>, nativeRuleDirs?: string[] }} [opts]
 * @returns {{ items: import("./state.mjs").PendingItem[], silentShownKeys: string[] }}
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

  /** @type {import("./state.mjs").PendingItem[]} */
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
