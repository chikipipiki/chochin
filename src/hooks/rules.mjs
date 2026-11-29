// @ts-check
// The path-scoped rules that apply to some files. Claude Code loads a rule when the Read tool reads a file
// its `paths:` match, but not when a Bash command reads it, so post-read.mjs adds them.
import { readdirSync, readFileSync } from "node:fs"
import { join, sep } from "node:path"
import picomatch from "picomatch"
import { parseDocument } from "yaml"
import { seen } from "./session.mjs"

// Claude Code loads rules only from here, and these must be the rules a Read would load.
const RULES_DIR = ".claude/rules"

/** @typedef {{ path: string, body: string, isMatch: (rel: string) => boolean }} Rule */

/** The rules with `paths:` frontmatter; unscoped ones load at session start. @param {string} root @returns {Rule[]} */
export function scopedRules(root) {
  /** @type {string[]} */
  let files
  try {
    files = readdirSync(join(root, RULES_DIR), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".md"))
      .map((f) => f.split(sep).join("/"))
  } catch {
    return []
  }
  /** @type {Rule[]} */
  const rules = []
  for (const file of files.sort()) {
    const text = readFileSync(join(root, RULES_DIR, file), "utf8").replace(/\r\n/g, "\n")
    const fm = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(text)
    if (!fm) continue
    const paths = parseDocument(fm[1] ?? "").toJS()?.paths
    const globs = (Array.isArray(paths) ? paths : [paths]).filter((p) => typeof p === "string")
    if (globs.length === 0) continue
    rules.push({ path: `${RULES_DIR}/${file}`, body: text.slice(fm[0].length).trim(), isMatch: picomatch(globs, { dot: true }) })
  }
  return rules
}

/**
 * The rules matching any of `rels` that `state.shown` doesn't hold yet, each as its path and text, and
 * marks them shown. With `tell` false (a Read, which Claude Code answers with them itself) they're only
 * marked, so a later Bash read doesn't repeat them.
 * @param {string} root @param {string[]} rels @param {import("./session.mjs").State} state @param {boolean} tell
 */
export function ruleBriefing(root, rels, state, tell) {
  const shown = new Set(state.shown)
  // WHY: Bash reads get the rules a Claude Code Read would load
  const key = (/** @type {Rule} */ rule) => seen(root, `rule:${rule.path}`)
  const fresh = scopedRules(root).filter((rule) => !shown.has(key(rule)) && rels.some(rule.isMatch))
  fresh.forEach((rule) => shown.add(key(rule)))
  state.shown = [...shown]
  return tell ? fresh.flatMap((rule) => [`--- ${rule.path}`, rule.body]) : []
}
