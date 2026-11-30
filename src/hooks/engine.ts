// Harness-agnostic lifecycle hook orchestrator driven by pluggable BriefingSources and StopChecks.
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { CONFIG_FILE, DEFAULT_RECORDS, findRoot, locate, readConfig } from "../core/config.ts"
import { git } from "../core/git.ts"
import { readCommands } from "../core/usage.ts"
import {
  claimUnseen,
  enqueue,
  flush,
  renderBriefing,
  type BriefingSource,
  type HarnessContext,
  type SessionScope,
} from "./briefing.ts"
import type { PreparedStopCheck, StopCheck } from "./checks/base.ts"
import { LongCommentStopCheck } from "./checks/comments.ts"
import { LintStopCheck } from "./checks/lint.ts"
import { parseShellCommand } from "./shell.ts"
import { AdrBriefingSource } from "./sources/adr.ts"
import { ScopedRuleBriefingSource } from "./sources/rules.ts"
import {
  FileSessionStore,
  noteKnown,
  seen,
  type ISessionStore,
  type PendingItem,
  type SessionState,
} from "./state.ts"
import { canonicalDirs, locateRepos, type LocatedRepo } from "./workspace.ts"

export interface SessionStartParams {
  scope: SessionScope
  workspaceDirs: readonly string[]
  isCompact?: boolean
}

export interface PostReadParams {
  scope: SessionScope
  files?: readonly string[]
  shellCommand?: string
  cwd?: string
}

export interface PreEditParams {
  scope: SessionScope
  files: readonly string[]
  cwd?: string
}

export interface PreEditDecision {
  deny: boolean
  reason: string
}

export interface PreInvocationParams {
  scope: SessionScope
}

export interface StopParams {
  scope: SessionScope
  workspaceDirs: readonly string[]
  alreadyContinuing?: boolean
  stopTurnKey?: string
}

export interface StopDecision {
  block: boolean
  reason: string
}

function safeRecordsDir(root: string): string {
  try {
    return readConfig(root).config.records
  } catch {
    return DEFAULT_RECORDS
  }
}

export class HookEngine {
  private readonly store: ISessionStore
  private readonly sources: readonly BriefingSource[]
  private readonly stopChecks: readonly StopCheck[]

  constructor(
    store: ISessionStore,
    sources: readonly BriefingSource[],
    stopChecks: readonly StopCheck[],
  ) {
    this.store = store
    this.sources = sources
    this.stopChecks = stopChecks
  }

  /**
   * SessionStart handler: resets agent state on compaction, locates opted-in repos, and formats orientation.
   */
  onSessionStart({ scope, workspaceDirs, isCompact = false }: SessionStartParams, ctx: HarnessContext): string | null {
    if (isCompact) this.store.clearAgent(scope.agentKey)
    const repos = locateRepos(workspaceDirs)
    if (repos.length === 0) return null

    const listed = (labelled: readonly LocatedRepo[]): string[] =>
      labelled.map(({ root, label }) => `  ${label}: records in ${safeRecordsDir(root)}/`)
    const inOne = `Proceed normally with the user's task — hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front. Only query proactively with \`${ctx.cliCmd} -C <repo> search <topic>\` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question — never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the ${ctx.skillName} skill.`

    if (repos[0].label === null) {
      const { root } = repos[0]
      const below = repos.slice(1)
      return [
        `This repo keeps its architecture decisions as records in ${safeRecordsDir(root)}/ (chochin). Proceed normally with the user's task — hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front.`,
        `Only query proactively with \`${ctx.cliCmd} search <topic>\` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question — never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the ${ctx.skillName} skill.`,
        ...(below.length === 0
          ? []
          : ["The repos below it keep their own records, for their own files (chochin):", ...listed(below), inOne]),
        `Targeted read commands (\`${ctx.cliCmd} help\` lists every command):`,
        ...readCommands(ctx.cliCmd),
      ].join("\n")
    }

    return [
      "These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:",
      ...listed(repos),
      inOne,
      `Targeted read commands, run as \`${ctx.cliCmd} -C <repo> <command>\` (\`${ctx.cliCmd} help\` lists every command):`,
      ...readCommands(`${ctx.cliCmd} -C <repo>`),
    ].join("\n")
  }

  /**
   * PostToolUse (Read / Shell) handler: extracts read files & known slugs, computes fresh briefings
   * outside the lock, then enqueues (and immediately flushes for inline adapters) inside one short lock.
   */
  onPostRead({ scope, files = [], shellCommand, cwd }: PostReadParams, ctx: HarnessContext): string | null {
    const baseCwd = cwd || process.cwd()
    const allFiles: string[] = [...files]
    const knownByRoot = new Map<string, Set<string>>()
    const isShell = typeof shellCommand === "string" && shellCommand.length > 0

    if (isShell) {
      const parsed = parseShellCommand(shellCommand, baseCwd)
      allFiles.push(...parsed.files)
      for (const [root, slugs] of parsed.knownSlugsByRoot) {
        const set = knownByRoot.get(root) ?? new Set<string>()
        slugs.forEach((s) => set.add(s))
        knownByRoot.set(root, set)
      }
    }

    const byRoot = new Map<string, string[]>()
    const allByRoot = new Map<string, string[]>()
    for (const file of allFiles.filter(Boolean)) {
      const found = locate(baseCwd, file)
      if (!found) continue
      let dir: string
      try {
        dir = readConfig(found.root).config.records
      } catch {
        continue
      }
      const allRels = allByRoot.get(found.root) ?? []
      if (!allRels.includes(found.rel)) allRels.push(found.rel)
      allByRoot.set(found.root, allRels)

      const recordMatch = found.rel.startsWith(`${dir}/`)
        ? found.rel.slice(dir.length + 1).match(/^([^/]+)\.md$/)
        : null
      if (recordMatch) {
        const set = knownByRoot.get(found.root) ?? new Set<string>()
        set.add(recordMatch[1])
        knownByRoot.set(found.root, set)
      } else {
        const rels = byRoot.get(found.root) ?? []
        if (!rels.includes(found.rel)) rels.push(found.rel)
        byRoot.set(found.root, rels)
      }
    }

    if (allByRoot.size === 0 && knownByRoot.size === 0) return null

    const snapshot = this.store.read(scope.agentKey)
    const shownSet = new Set<string>(snapshot.shown)
    for (const [root, slugs] of knownByRoot) {
      for (const slug of slugs) shownSet.add(seen(root, slug))
    }

    const readSources = this.sources.filter((s) => s.appliesOn.includes("read"))
    const computedItems: PendingItem[] = []
    const silentShownKeys: string[] = []

    for (const [root, allRels] of allByRoot) {
      const adrRels = byRoot.get(root) ?? []
      for (const source of readSources) {
        try {
          const contribution = source.collect({
            mode: "read",
            root,
            files: allRels,
            adrFiles: adrRels,
            shown: shownSet,
            isShell,
            ctx,
          })
          computedItems.push(...contribution.items)
          silentShownKeys.push(...contribution.silentShownKeys)
        } catch {
          // Isolate per-repo/source failures so other repos in the same tool call still receive briefings.
        }
      }
    }

    if (computedItems.length === 0 && silentShownKeys.length === 0 && knownByRoot.size === 0) return null

    return this.store.update(scope.agentKey, (state) => {
      for (const [root, slugs] of knownByRoot) noteKnown(state, root, [...slugs])
      enqueue(state, computedItems, silentShownKeys)
      return ctx.delivery === "inline" ? flush(state, this.sources, ctx) : null
    })
  }

  /**
   * PreToolUse (Edit / Write) handler: pauses an edit once with applicable edit-mode briefings
   * (e.g. ADRs & stale markers, never scoped rules) if unseen, records edited repos for Stop,
   * and clears any stale `lastStopBlock`.
   */
  onPreEdit({ scope, files, cwd }: PreEditParams, ctx: HarnessContext): PreEditDecision {
    const baseCwd = cwd || process.cwd()
    const byRoot = new Map<string, string[]>()
    for (const file of files.filter(Boolean)) {
      const found = locate(baseCwd, file)
      if (!found) continue
      const rels = byRoot.get(found.root) ?? []
      if (!rels.includes(found.rel)) rels.push(found.rel)
      byRoot.set(found.root, rels)
    }
    if (byRoot.size === 0) return { deny: false, reason: "" }

    const agentSnapshot = this.store.read(scope.agentKey)
    const sessionSnapshot =
      scope.agentKey === scope.sessionKey ? agentSnapshot : this.store.read(scope.sessionKey)
    const shownSet = new Set<string>(agentSnapshot.shown)

    const editSources = this.sources.filter((s) => s.appliesOn.includes("edit"))
    const computedItems: PendingItem[] = []
    for (const [root, rels] of byRoot) {
      for (const source of editSources) {
        try {
          const contribution = source.collect({
            mode: "edit",
            root,
            files: rels,
            adrFiles: rels,
            shown: shownSet,
            isShell: false,
            ctx,
          })
          computedItems.push(...contribution.items)
        } catch {
          // Isolate per-repo/source failures so other repos in the same tool call still receive briefings.
        }
      }
    }

    const editedRoots = [...byRoot.keys()]
    const needsSessionUpdate =
      Boolean(sessionSnapshot.lastStopBlock) || editedRoots.some((r) => !sessionSnapshot.roots.includes(r))

    if (!needsSessionUpdate && computedItems.length === 0) return { deny: false, reason: "" }

    const updateSession = (state: SessionState): void => {
      for (const root of editedRoots) {
        if (!state.roots.includes(root)) state.roots.push(root)
      }
      delete state.lastStopBlock
    }

    let surviving: PendingItem[] = []
    if (scope.agentKey === scope.sessionKey) {
      surviving = this.store.update(scope.agentKey, (state) => {
        updateSession(state)
        return claimUnseen(state, computedItems)
      })
    } else {
      if (needsSessionUpdate) this.store.update(scope.sessionKey, updateSession)
      if (computedItems.length > 0) {
        surviving = this.store.update(scope.agentKey, (state) => claimUnseen(state, computedItems))
      }
    }

    if (surviving.length === 0) return { deny: false, reason: "" }
    const relLabel = [...byRoot.values()].flat().join(", ")
    const reason = renderBriefing(surviving, editSources, ctx, { mode: "edit", rel: relLabel }) ?? ""
    return reason ? { deny: true, reason } : { deny: false, reason: "" }
  }

  /**
   * PreInvocation handler (for deferred adapters like `agy`): flushes queued read briefings.
   */
  onPreInvocation({ scope }: PreInvocationParams, ctx: HarnessContext): string | null {
    if (this.store.read(scope.agentKey).pending.length === 0) return null
    return this.store.update(scope.agentKey, (state) => flush(state, this.sources, ctx))
  }

  /**
   * Stop handler: runs git status and all registered stop checks outside the lock for every dirty repo.
   */
  onStop(
    { scope, workspaceDirs, alreadyContinuing = false, stopTurnKey }: StopParams,
    ctx: HarnessContext,
  ): StopDecision {
    const pass: StopDecision = { block: false, reason: "" }
    if (alreadyContinuing) return pass

    const snapshot = this.store.read(scope.sessionKey)
    const homeRoots = canonicalDirs(workspaceDirs)
      .map((dir) => findRoot(dir))
      .filter((r): r is string => r !== null)
    const homeSet = new Set<string>(homeRoots)
    const roots = [...new Set([...homeRoots, ...snapshot.roots])].filter(
      (root) => typeof root === "string" && existsSync(join(root, CONFIG_FILE)),
    )
    const dirtyRoots = roots.filter((root) => {
      try {
        return git(["status", "--porcelain"], root).trim() !== ""
      } catch {
        return false
      }
    })
    if (dirtyRoots.length === 0) {
      if (stopTurnKey !== undefined && scope.sessionKey && snapshot.lastStopBlock) {
        this.store.update(scope.sessionKey, (state) => {
          delete state.lastStopBlock
        })
      }
      return pass
    }

    const stopSig =
      stopTurnKey !== undefined && scope.sessionKey
        ? createHash("sha256")
            .update(`${stopTurnKey}\0${[...dirtyRoots].sort().join("\0")}`)
            .digest("hex")
            .slice(0, 24)
        : null
    if (stopSig && snapshot.lastStopBlock === stopSig) return pass

    const snapshotFlagged = new Set<string>(snapshot.flagged)
    const prepared: PreparedStopCheck[] = []

    for (const root of dirtyRoots) {
      const where = homeSet.has(root) && homeSet.size === 1 ? "" : ` in ${root}`
      for (const check of this.stopChecks) {
        try {
          const result = check.prepare({ root, where, flagged: snapshotFlagged, ctx })
          if (result) prepared.push(result)
        } catch {
          // Isolate per-repo/check failures so other dirty repos and checks still run.
        }
      }
    }

    const hasFlagKeys = prepared.some((p) => p.flagKeys.length > 0)
    const needsStoreUpdate =
      Boolean(scope.sessionKey) &&
      (hasFlagKeys ||
        (prepared.length > 0 && Boolean(stopSig)) ||
        (stopTurnKey !== undefined && Boolean(snapshot.lastStopBlock)))

    let lines: string[] = []
    if (needsStoreUpdate) {
      let alreadyBlocked = false
      this.store.update(scope.sessionKey, (state) => {
        if (stopSig && state.lastStopBlock === stopSig) {
          alreadyBlocked = true
          return
        }
        const claimedKeys = new Set<string>()
        if (hasFlagKeys) {
          const liveFlagged = new Set<string>(state.flagged)
          for (const p of prepared) {
            for (const key of p.flagKeys) {
              if (liveFlagged.has(key)) continue
              liveFlagged.add(key)
              claimedKeys.add(key)
            }
          }
          state.flagged = [...liveFlagged]
        }
        const formatted: string[] = []
        for (const p of prepared) {
          formatted.push(...p.format(claimedKeys))
        }
        lines = formatted
        if (formatted.length > 0 && stopSig) {
          state.lastStopBlock = stopSig
        } else if (formatted.length === 0 && stopTurnKey !== undefined && state.lastStopBlock) {
          delete state.lastStopBlock
        }
      })
      if (alreadyBlocked) return pass
    } else {
      const claimedKeys = new Set<string>()
      for (const p of prepared) {
        for (const key of p.flagKeys) claimedKeys.add(key)
      }
      for (const p of prepared) {
        lines.push(...p.format(claimedKeys))
      }
    }

    if (lines.length === 0) return pass
    return { block: true, reason: lines.join("\n") }
  }
}

export function createDefaultHookEngine(store: ISessionStore = new FileSessionStore()): HookEngine {
  return new HookEngine(
    store,
    [new AdrBriefingSource(), new ScopedRuleBriefingSource()],
    [new LintStopCheck(), new LongCommentStopCheck()],
  )
}
