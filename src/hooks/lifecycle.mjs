// @ts-check
// Thin lifecycle hook orchestrators shared by all harness adapters.
import { existsSync } from "node:fs"
import { join } from "node:path"
import { readCommands } from "../cli/usage.mjs"
import { CONFIG_FILE, findRoot, locate, readConfig, recordDir } from "../core/config.mjs"
import { git } from "../core/git.mjs"
import { lint } from "../records/lint.mjs"
import { blockKey, changedComments, formatBlock } from "../scan/comments.mjs"
import { computeBriefingItems, enqueue, flush, renderItems } from "./briefing.mjs"
import { matchScopedRules } from "./rules.mjs"
import { parseShellCommand } from "./shell.mjs"
import { clearAgentState, noteKnown, readSession, seen, withSession } from "./state.mjs"
import { canonicalDirs, locateRepos } from "./workspace.mjs"

/** @typedef {import("./briefing.mjs").HarnessContext} HarnessContext */
/** @typedef {import("./briefing.mjs").SessionScope} SessionScope */
/** @typedef {import("./state.mjs").PendingItem} PendingItem */
/** @typedef {import("./state.mjs").State} State */

/**
 * SessionStart handler: resets agent state on compaction, locates opted-in repos, and formats orientation.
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
 * PostToolUse (Read / Shell) handler: extracts read files & known slugs, computes fresh briefings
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
 * (never scoped rules) if unseen, records edited repos for Stop, and clears any stale `lastStopBlock`.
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

  const agentSnapshot = readSession(scope.agentKey, ctx.stateDir)
  const sessionSnapshot =
    scope.agentKey === scope.sessionKey ? agentSnapshot : readSession(scope.sessionKey, ctx.stateDir)
  const shownSet = new Set(agentSnapshot.shown)

  /** @type {PendingItem[]} */
  const computedItems = []
  for (const [root, rels] of byRoot) {
    const { items } = computeBriefingItems(root, rels, shownSet, { includeRules: false })
    computedItems.push(...items)
  }

  const editedRoots = [...byRoot.keys()]
  const needsSessionUpdate =
    Boolean(sessionSnapshot.lastStopBlock) || editedRoots.some((r) => !sessionSnapshot.roots.includes(r))

  if (!needsSessionUpdate && computedItems.length === 0) return { deny: false, reason: "" }

  /** @param {State} state */
  const updateSession = (state) => {
    for (const root of editedRoots) {
      if (!state.roots.includes(root)) state.roots.push(root)
    }
    delete state.lastStopBlock
  }

  /** @param {State} state @returns {PendingItem[]} */
  const claimFresh = (state) => {
    if (computedItems.length === 0) return []
    const liveShown = new Set(state.shown)
    /** @type {PendingItem[]} */
    const claimed = []
    for (const item of computedItems) {
      if (liveShown.has(item.key) || (item.realpathKey && liveShown.has(item.realpathKey))) continue
      liveShown.add(item.key)
      if (item.realpathKey) liveShown.add(item.realpathKey)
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
        updateSession(state)
        return claimFresh(state)
      },
      ctx.stateDir,
    )
  } else {
    if (needsSessionUpdate) withSession(scope.sessionKey, updateSession, ctx.stateDir)
    if (computedItems.length > 0) surviving = withSession(scope.agentKey, claimFresh, ctx.stateDir)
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
 * Stop handler: runs git status, lint, and long-comment checks outside the lock for every dirty repo.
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
  /** @type {{ root: string, where: string, lintErrors: import("../records/lint.mjs").Finding[], commentsConfig: import("../core/config.mjs").Comments | null, candidateComments: import("../scan/comments.mjs").CommentBlock[] }[]} */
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

  /** @type {Map<string, import("../scan/comments.mjs").CommentBlock[]>} */
  const freshCommentsByRoot = new Map()
  if (checks.some((c) => c.candidateComments.length > 0)) {
    withSession(
      scope.sessionKey,
      (state) => {
        const liveFlagged = new Set(state.flagged)
        for (const c of checks) {
          if (c.candidateComments.length === 0) continue
          /** @type {import("../scan/comments.mjs").CommentBlock[]} */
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
