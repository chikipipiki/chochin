// @ts-check
// Single generalized hook core shared by all harness adapters (Claude Code, Antigravity `agy`, etc.).
import { existsSync, realpathSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { blockKey, changedComments, formatBlock } from "../comments.mjs"
import { CONFIG_FILE, findRoot, locate, readConfig } from "../config.mjs"
import { lint } from "../lint.mjs"
import { loadRecords, recordDir, status } from "../load.mjs"
import { applicableTo, formatLine } from "../query.mjs"
import { git, reposUnder } from "../repo.mjs"
import { readCommands } from "../usage.mjs"
import { matchScopedRules } from "./rules.mjs"
import { clearAgentState, noteKnown, readSession, seen, withSession } from "./session.mjs"
import { parseShellCommand } from "./shell.mjs"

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
 * @typedef {import("./session.mjs").PendingItem} PendingItem
 * @typedef {import("./session.mjs").State} State
 */

/** @param {string} path */
function isChochinRoot(path) {
  if (!existsSync(join(path, CONFIG_FILE))) return false
  const root = findRoot(path)
  return root !== null && relative(realpathSync.native(path), root) === ""
}

/**
 * Deduplicates workspace directories by canonical native realpath, skipping missing/unreadable dirs.
 * @param {string[]} dirs
 * @returns {string[]}
 */
function canonicalDirs(dirs) {
  /** @type {string[]} */
  const out = []
  /** @type {Set<string>} */
  const seenDirs = new Set()
  for (const dir of dirs) {
    if (!dir) continue
    try {
      const real = realpathSync.native(dir)
      if (!seenDirs.has(real)) {
        seenDirs.add(real)
        out.push(real)
      }
    } catch {
      // Directory does not exist or is unreadable.
    }
  }
  return out
}

/**
 * Locates opted-in Chochin repos holding or up to two levels below `workspaceDirs`.
 * @param {string[]} workspaceDirs
 * @returns {{ root: string, label: string | null }[]}
 */
export function locateRepos(workspaceDirs) {
  const dirs = canonicalDirs(workspaceDirs)
  /** @type {{ root: string, label: string | null, isHome: boolean }[]} */
  const found = []
  /** @type {Set<string>} */
  const seenRoots = new Set()

  for (const dir of dirs) {
    const root = findRoot(dir)
    if (root && !seenRoots.has(root)) {
      seenRoots.add(root)
      found.push({ root, label: null, isHome: true })
    }
    const below = reposUnder(dir, 2, isChochinRoot).sort()
    for (const path of below) {
      const subRoot = realpathSync.native(path)
      if (seenRoots.has(subRoot)) continue
      seenRoots.add(subRoot)
      const rel = relative(dir, path).split(sep).join("/")
      found.push({ root: subRoot, label: dirs.length > 1 ? subRoot : rel, isHome: false })
    }
  }

  const homeCount = found.filter((r) => r.isHome).length
  return found.map(({ root, label, isHome }) => ({
    root,
    label: isHome ? (homeCount > 1 ? root : null) : label,
  }))
}

/**
 * Computes fresh ADR, stale-marker, and (optionally) scoped-rule items for `rels` in `root`.
 * Runs strictly outside `withSession` so FS/YAML/glob work never holds the session lock.
 *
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
      const next = record.fm["superseded-by"]
      const where = status(record) === "superseded" && next ? `superseded by ${next}` : status(record)
      items.push({
        key,
        kind: "stale",
        root,
        line: `  stale marker ${marker.file}:${marker.line} names ${marker.slug} (${where}); migrate it while you're here`,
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
 * Renders briefing lines, contextual footers, and scoped rule blocks strictly for the surviving `items`.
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
 * Marks `silentShownKeys` directly in `state.shown` and appends unseen, non-duplicate `items` to `state.pending`.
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

/**
 * SessionStart handler: resets agent state on compaction, locates opted-in repos across `workspaceDirs`,
 * and formats a crisp orientation without noisy undecided counts or version warnings.
 * @param {{ scope: SessionScope, workspaceDirs: string[], isCompact?: boolean }} params
 * @param {HarnessContext} ctx
 * @returns {string | null}
 */
export function onSessionStart({ scope, workspaceDirs, isCompact = false }, ctx) {
  if (isCompact) clearAgentState(scope.agentKey, ctx.stateDir)
  const repos = locateRepos(workspaceDirs)
  if (repos.length === 0) return null

  /** @param {{ root: string, label: string | null }[]} labelled */
  const listed = (labelled) =>
    labelled.map(({ root, label }) => `  ${label}: records in ${readConfig(root).config.records}/`)
  const inOne = `Before introducing a mechanism in one (a helper, abstraction, cache, retry, pattern or new seam), run \`${ctx.cliCmd} -C <repo> search <what it does>\`: an accepted record means use what it names. Undecided records are open questions (\`${ctx.cliCmd} -C <repo> list --status undecided\`); never treat one as settled in code. Recording, superseding, resolving or deprecating one goes through the ${ctx.skillName} skill.`

  if (repos[0].label === null) {
    const { root } = repos[0]
    const below = repos.slice(1)
    return [
      `This repo keeps its architecture decisions as records in ${readConfig(root).config.records}/ (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files. Before introducing a mechanism (a helper, abstraction, cache, retry, pattern or new seam), run \`${ctx.cliCmd} search <what it does>\`: an accepted record means use what it names.`,
      `Undecided records are open questions (\`${ctx.cliCmd} list --status undecided\`); never treat one as settled in code. Recording, superseding, resolving or deprecating one goes through the ${ctx.skillName} skill.`,
      ...(below.length === 0
        ? []
        : ["The repos below it keep their own records, for their own files (chochin):", ...listed(below), inOne]),
      `Commands that read the records (\`${ctx.cliCmd} help\` lists every command):`,
      ...readCommands(ctx.cliCmd),
    ].join("\n")
  }

  return [
    "These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:",
    ...listed(repos),
    inOne,
    `Commands that read the records, run as \`${ctx.cliCmd} -C <repo> <command>\` (\`${ctx.cliCmd} help\` lists every command):`,
    ...readCommands(`${ctx.cliCmd} -C <repo>`),
  ].join("\n")
}

/**
 * PostToolUse (Read / Shell) handler: extracts read files & known slugs, computes fresh ADR/rule briefings
 * outside the lock, then enqueues (and immediately flushes for inline adapters) inside one short lock.
 * @param {{ scope: SessionScope, files?: string[], shellCommand?: string, cwd?: string }} params
 * @param {HarnessContext} ctx
 * @returns {string | null}
 */
export function onPostRead({ scope, files = [], shellCommand, cwd }, ctx) {
  const baseCwd = cwd || process.cwd()
  /** @type {string[]} */
  const allFiles = [...files]
  /** @type {Map<string, Set<string>>} */
  const knownByRoot = new Map()
  const isShell = typeof shellCommand === "string" && shellCommand.length > 0

  if (isShell) {
    const parsed = parseShellCommand(shellCommand, baseCwd)
    allFiles.push(...parsed.files)
    for (const [root, slugs] of parsed.knownSlugsByRoot) {
      const set = knownByRoot.get(root) ?? new Set()
      slugs.forEach((s) => set.add(s))
      knownByRoot.set(root, set)
    }
  }

  /** @type {Map<string, string[]>} */
  const byRoot = new Map()
  /** @type {Map<string, string[]>} */
  const allByRoot = new Map()
  for (const file of allFiles.filter(Boolean)) {
    const found = locate(baseCwd, file)
    if (!found) continue
    const allRels = allByRoot.get(found.root) ?? []
    if (!allRels.includes(found.rel)) allRels.push(found.rel)
    allByRoot.set(found.root, allRels)

    const dir = recordDir(found.root)
    const recordMatch = found.rel.startsWith(`${dir}/`) ? found.rel.slice(dir.length + 1).match(/^([^/]+)\.md$/) : null
    if (recordMatch) {
      const set = knownByRoot.get(found.root) ?? new Set()
      set.add(recordMatch[1])
      knownByRoot.set(found.root, set)
    } else {
      const rels = byRoot.get(found.root) ?? []
      if (!rels.includes(found.rel)) rels.push(found.rel)
      byRoot.set(found.root, rels)
    }
  }

  if (allByRoot.size === 0 && knownByRoot.size === 0) return null

  const snapshot = readSession(scope.agentKey, ctx.stateDir)
  const shownSet = new Set(snapshot.shown)
  for (const [root, slugs] of knownByRoot) {
    for (const slug of slugs) shownSet.add(seen(root, slug))
  }

  /** @type {PendingItem[]} */
  const computedItems = []
  /** @type {string[]} */
  const silentShownKeys = []

  for (const [root, allRels] of allByRoot) {
    const adrRels = byRoot.get(root) ?? []
    if (adrRels.length > 0) {
      const { items } = computeBriefingItems(root, adrRels, shownSet, { includeRules: false })
      computedItems.push(...items)
    }
    const rules = matchScopedRules(root, allRels, {
      shown: shownSet,
      nativeRuleDirs: isShell ? [] : ctx.nativeRuleDirs,
    })
    computedItems.push(...rules.items)
    silentShownKeys.push(...rules.silentShownKeys)
  }

  if (computedItems.length === 0 && silentShownKeys.length === 0 && knownByRoot.size === 0) return null

  return withSession(
    scope.agentKey,
    (state) => {
      for (const [root, slugs] of knownByRoot) noteKnown(state, root, [...slugs])
      enqueue(state, computedItems, silentShownKeys)
      return ctx.delivery === "inline" ? flush(state, ctx) : null
    },
    ctx.stateDir,
  )
}

/**
 * PreToolUse (Edit / Write) handler: pauses an edit once with applicable ADR & stale-marker briefings
 * (never scoped rules) if not yet shown to this agent, and records edited repos for Stop.
 * @param {{ scope: SessionScope, files: string[], cwd?: string }} params
 * @param {HarnessContext} ctx
 * @returns {{ deny: boolean, reason: string }}
 */
export function onPreEdit({ scope, files, cwd }, ctx) {
  const baseCwd = cwd || process.cwd()
  /** @type {Map<string, string[]>} */
  const byRoot = new Map()
  for (const file of files.filter(Boolean)) {
    const found = locate(baseCwd, file)
    if (!found) continue
    const rels = byRoot.get(found.root) ?? []
    if (!rels.includes(found.rel)) rels.push(found.rel)
    byRoot.set(found.root, rels)
  }
  if (byRoot.size === 0) return { deny: false, reason: "" }

  const snapshot = readSession(scope.agentKey, ctx.stateDir)
  const shownSet = new Set(snapshot.shown)
  /** @type {PendingItem[]} */
  const computedItems = []
  for (const [root, rels] of byRoot) {
    const { items } = computeBriefingItems(root, rels, shownSet, { includeRules: false })
    computedItems.push(...items)
  }

  const editedRoots = [...byRoot.keys()]
  /** @param {State} state */
  const noteRoots = (state) => {
    for (const root of editedRoots) {
      if (!state.roots.includes(root)) state.roots.push(root)
    }
  }
  /** @param {State} state @returns {PendingItem[]} */
  const claimFresh = (state) => {
    if (computedItems.length === 0) return []
    const liveShown = new Set(state.shown)
    /** @type {PendingItem[]} */
    const claimed = []
    for (const item of computedItems) {
      if (liveShown.has(item.key)) continue
      liveShown.add(item.key)
      claimed.push(item)
    }
    if (claimed.length > 0) state.shown = [...liveShown]
    return claimed
  }

  /** @type {PendingItem[]} */
  let surviving = []
  if (scope.agentKey === scope.sessionKey) {
    surviving = withSession(
      scope.agentKey,
      (state) => {
        noteRoots(state)
        return claimFresh(state)
      },
      ctx.stateDir,
    )
  } else {
    withSession(scope.sessionKey, noteRoots, ctx.stateDir)
    if (computedItems.length > 0) {
      surviving = withSession(scope.agentKey, claimFresh, ctx.stateDir)
    }
  }

  if (surviving.length === 0) return { deny: false, reason: "" }
  const relLabel = [...byRoot.values()].flat().join(", ")
  const reason = renderItems(surviving, ctx, { mode: "edit", rel: relLabel }) ?? ""
  return reason ? { deny: true, reason } : { deny: false, reason: "" }
}

/**
 * PreInvocation handler (for deferred adapters like `agy`): flushes queued read briefings.
 * @param {{ scope: SessionScope }} params
 * @param {HarnessContext} ctx
 * @returns {string | null}
 */
export function onPreInvocation({ scope }, ctx) {
  return withSession(scope.agentKey, (state) => flush(state, ctx), ctx.stateDir)
}

/** @param {string} root @param {number} near */
function safeChangedComments(root, near) {
  try {
    return changedComments(root, "HEAD", near)
  } catch {
    return []
  }
}

/**
 * Stop handler: runs git status, lint, and long-comment checks outside the lock for every dirty repo in
 * `workspaceDirs` or edited during the session, recording newly flagged comments via a short lock.
 * @param {{ scope: SessionScope, workspaceDirs: string[], alreadyContinuing?: boolean }} params
 * @param {HarnessContext} ctx
 * @returns {{ block: boolean, reason: string }}
 */
export function onStop({ scope, workspaceDirs, alreadyContinuing = false }, ctx) {
  const pass = { block: false, reason: "" }
  if (alreadyContinuing) return pass

  const snapshot = readSession(scope.sessionKey, ctx.stateDir)
  const homeRoots = canonicalDirs(workspaceDirs)
    .map((dir) => findRoot(dir))
    .filter((r) => r !== null)
  const homeSet = new Set(homeRoots)
  const roots = [...new Set([...homeRoots, ...snapshot.roots])].filter(
    (root) => typeof root === "string" && existsSync(join(root, CONFIG_FILE)),
  )
  if (roots.length === 0) return pass

  const snapshotFlagged = new Set(snapshot.flagged)
  /** @type {{ root: string, where: string, lintErrors: import("../lint.mjs").Finding[], commentsConfig: import("../config.mjs").Comments | null, candidateComments: import("../comments.mjs").CommentBlock[] }[]} */
  const checks = []

  for (const root of roots) {
    if (git(["status", "--porcelain"], root).trim() === "") continue
    const where = homeSet.has(root) && homeRoots.length === 1 ? "" : ` in ${root}`
    const { errors: lintErrors } = lint(root)
    const cfg = readConfig(root)
    const commentsConfig = cfg.errors.length > 0 ? null : cfg.config.comments
    const candidateComments = commentsConfig
      ? safeChangedComments(root, commentsConfig.near).filter((b) => !snapshotFlagged.has(seen(root, blockKey(b))))
      : []
    checks.push({ root, where, lintErrors, commentsConfig, candidateComments })
  }

  /** @type {Map<string, import("../comments.mjs").CommentBlock[]>} */
  const freshCommentsByRoot = new Map()
  if (checks.some((c) => c.candidateComments.length > 0)) {
    withSession(
      scope.sessionKey,
      (state) => {
        const liveFlagged = new Set(state.flagged)
        for (const c of checks) {
          if (c.candidateComments.length === 0) continue
          /** @type {import("../comments.mjs").CommentBlock[]} */
          const fresh = []
          for (const b of c.candidateComments) {
            const key = seen(c.root, blockKey(b))
            if (liveFlagged.has(key)) continue
            liveFlagged.add(key)
            fresh.push(b)
          }
          if (fresh.length > 0) freshCommentsByRoot.set(c.root, fresh)
        }
        state.flagged = [...liveFlagged]
      },
      ctx.stateDir,
    )
  }

  /** @type {string[]} */
  const lines = []
  for (const c of checks) {
    if (c.lintErrors.length > 0) {
      lines.push(
        `${ctx.cliCmd} lint found ${c.lintErrors.length} error(s)${c.where}. Fix them before finishing; broken scope or exemplars are fixed with ${ctx.cliCmd} set, never by hand (${ctx.skillName} skill):`,
        ...c.lintErrors.map((f) => `  ${f.where}: ${f.message}`),
      )
    }
    const fresh = freshCommentsByRoot.get(c.root) ?? []
    if (fresh.length > 0 && c.commentsConfig) {
      const rule = c.commentsConfig.rule ? `the comment rule in ${c.commentsConfig.rule}` : "the repo's comment rule"
      lines.push(
        `${fresh.length} comment(s) longer than ${c.commentsConfig.maxLines} lines in or near your changes${c.where}. Classify each one by ${rule} before finishing (${ctx.skillName} flow 7, Long comment):`,
        ...fresh.map((b) => `  ${formatBlock(b)}`),
      )
    }
  }

  if (lines.length === 0) return pass
  return { block: true, reason: lines.join("\n") }
}
