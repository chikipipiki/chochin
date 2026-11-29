// @ts-check
import { formatLine, formatStaleTarget } from "../records/format.mjs"
import { applicableTo } from "../records/match.mjs"
import { loadRecords, status } from "../records/model.mjs"
import { matchScopedRules } from "./rules.mjs"
import { seen } from "./state.mjs"

/**
 * @typedef {{
 *   harness: "claude" | "agy",
 *   cliCmd: string,
 *   skillName: string,
 *   delivery: "inline" | "deferred",
 *   nativeRuleDirs: string[],
 *   stateDir?: string,
 * }} HarnessContext
 *
 * @typedef {{
 *   agentKey: string | null,
 *   sessionKey: string | null,
 * }} SessionScope
 *
 * @typedef {import("./state.mjs").PendingItem} PendingItem
 * @typedef {import("./state.mjs").State} State
 */

/**
 * Computes fresh ADR, stale-marker, and (optionally) scoped-rule items for `rels` in `root`.
 * Runs strictly outside `withSession` so FS/YAML/glob work never holds the session lock.
 * @param {string} root
 * @param {string[]} rels
 * @param {Set<string>} shownSet
 * @param {{ includeRules?: boolean, nativeRuleDirs?: string[], isShell?: boolean }} [opts]
 * @returns {{ items: PendingItem[], silentShownKeys: string[] }}
 */
export function computeBriefingItems(root, rels, shownSet, opts = {}) {
  const { includeRules = true, nativeRuleDirs = [], isShell = false } = opts
  /** @type {PendingItem[]} */
  const items = []
  /** @type {string[]} */
  const silentShownKeys = []

  if (rels.length > 0) {
    const { applicable, stale } = applicableTo(root, loadRecords(root), rels)
    for (const { record, reasons } of applicable) {
      const key = seen(root, record.slug)
      if (shownSet.has(key)) continue
      items.push({
        key,
        kind: "adr",
        root,
        line: `  ${formatLine(record)}  (${record.file}; ${reasons.join("; ")})`,
        status: status(record),
        file: record.file,
      })
    }
    for (const { marker, record } of stale) {
      const key = seen(root, `stale:${marker.file}:${marker.slug}`)
      if (shownSet.has(key)) continue
      items.push({
        key,
        kind: "stale",
        root,
        line: `  stale marker ${marker.file}:${marker.line} names ${marker.slug} (${formatStaleTarget(record)}); migrate it while you're here`,
      })
    }
    if (includeRules) {
      const matched = matchScopedRules(root, rels, {
        shown: shownSet,
        nativeRuleDirs: isShell ? [] : nativeRuleDirs,
      })
      items.push(...matched.items)
      silentShownKeys.push(...matched.silentShownKeys)
    }
  }

  return { items, silentShownKeys }
}

/**
 * Renders briefing lines, contextual footers, and scoped rule blocks strictly for surviving `items`.
 * @param {PendingItem[]} items
 * @param {HarnessContext} ctx
 * @param {{ mode?: "read" | "edit", rel?: string }} [opts]
 * @returns {string | null}
 */
export function renderItems(items, ctx, opts = {}) {
  const adrItems = items.filter((i) => i.kind === "adr")
  const staleItems = items.filter((i) => i.kind === "stale")
  const ruleItems = items.filter((i) => i.kind === "rule")
  if (adrItems.length === 0 && staleItems.length === 0 && ruleItems.length === 0) return null

  const out = []
  if (adrItems.length > 0 || staleItems.length > 0) {
    if (opts.mode === "edit") {
      out.push(
        `Edit paused once: read the records that apply to ${opts.rel || "this file"} (full record: read the file path shown or run \`${ctx.cliCmd} show <slug>\`), then send the edit again, changed if it needs to be. These won't pause an edit again this session (\`${ctx.cliCmd} for <path>\` lists them).`,
      )
    } else {
      out.push(
        `Records that apply to what you just read (each is told once; full record: read the file path shown or run \`${ctx.cliCmd} show <slug>\`; \`${ctx.cliCmd} for <path>\` lists them again):`,
      )
    }
    for (const item of adrItems) if (item.line) out.push(item.line)
    for (const item of staleItems) if (item.line) out.push(item.line)
    if (adrItems.some((i) => i.status === "accepted")) {
      out.push(
        `Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (${ctx.skillName} skill).`,
      )
    }
    if (adrItems.some((i) => i.status === "undecided")) {
      out.push(
        `An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is \`${ctx.cliCmd} resolve\` (${ctx.skillName} skill).`,
      )
    }
  }

  if (ruleItems.length > 0) {
    out.push("Rules that apply to what you just read (each is told once):")
    for (const item of ruleItems) {
      out.push(`--- ${item.file ?? ""}`, item.body ?? "")
    }
  }

  return out.join("\n")
}

/**
 * Marks `silentShownKeys` in `state.shown` and appends unseen, non-duplicate `items` to `state.pending`.
 * @param {State} state
 * @param {PendingItem[]} items
 * @param {string[]} [silentShownKeys]
 */
export function enqueue(state, items, silentShownKeys = []) {
  const shown = new Set(state.shown)
  for (const key of silentShownKeys) shown.add(key)
  state.shown = [...shown]

  const queuedKeys = new Set()
  for (const existing of state.pending) {
    queuedKeys.add(existing.key)
    if (existing.realpathKey) queuedKeys.add(existing.realpathKey)
  }

  for (const item of items) {
    if (shown.has(item.key) || (item.realpathKey && shown.has(item.realpathKey))) continue
    if (queuedKeys.has(item.key) || (item.realpathKey && queuedKeys.has(item.realpathKey))) continue
    state.pending.push(item)
    queuedKeys.add(item.key)
    if (item.realpathKey) queuedKeys.add(item.realpathKey)
  }
}

/**
 * Drains `state.pending` against `state.shown`, deduplicates surviving items, moves their keys into
 * `state.shown`, clears `state.pending`, and returns the rendered briefing string (or `null` if empty).
 * @param {State} state
 * @param {HarnessContext} ctx
 * @returns {string | null}
 */
export function flush(state, ctx) {
  if (state.pending.length === 0) return null
  const shown = new Set(state.shown)
  /** @type {PendingItem[]} */
  const surviving = []
  for (const item of state.pending) {
    if (shown.has(item.key) || (item.realpathKey && shown.has(item.realpathKey))) continue
    shown.add(item.key)
    if (item.realpathKey) shown.add(item.realpathKey)
    surviving.push(item)
  }
  state.shown = [...shown]
  state.pending = []
  return surviving.length > 0 ? renderItems(surviving, ctx) : null
}
