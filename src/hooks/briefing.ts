// Briefing interfaces and queue helpers (enqueue, renderBriefing, fitItems, deliver, flush) shared across all briefing
// sources.
import type { PendingItem, SessionState } from "./state.ts"

/**
 * Hook events an adapter handles. `subagent-start` orients a spawned subagent (no state is cleared); `pre-shell`
 * stores the time before a shell call; `post-failure` is a shell call that failed (Claude Code's
 * `PostToolUseFailure`), checked like `post-read`; `shell-denied` is a shell call refused before it ran (Claude Code's
 * `PermissionDenied`), whose stored time is dropped.
 */
export type HookEvent =
  | "session-start"
  | "subagent-start"
  | "pre-edit"
  | "pre-shell"
  | "post-read"
  | "post-failure"
  | "shell-denied"
  | "pre-invocation"
  | "stop"
export type DeliveryMode = "inline" | "deferred"
export type BriefingMode = "read" | "edit"

/** What an adapter tells the engine about its harness: everything the engine needs, naming no harness. */
export interface HarnessContext {
  /** How the agent runs chochin in its shell (`chochin`, or `node "<bundle>"`). */
  readonly cliCmd: string
  /** Whether `chochin` itself is a command in the agent's shell; if not, the orientation says to run `cliCmd`. */
  readonly cliOnPath: boolean
  readonly skillName: string
  readonly delivery: DeliveryMode
  /** Rule folders the harness loads itself for a file opened whole. */
  readonly nativeRuleDirs: readonly string[]
  /**
   * The harness also loads those rule folders for a file a shell command showed as its one file (`cat`, `head`, or a
   * `sed -n` line range, with no pipe or output redirect; `ParsedShellCommand.viewedWhole`).
   */
  readonly nativeRulesOnShellView: boolean
  /**
   * A record only a search's lines drew (by scope) is named, not summarised, and left unseen: a later read of a file
   * under it, or its first edit, tells it. Off where the agent may never see the edit pause's reason.
   */
  readonly searchNamesOnly: boolean
  /** Most characters one hook output carries, below the harness's own cap on hook text. */
  readonly budget: number
}

export interface SessionScope {
  readonly agentKey: string | null
  readonly sessionKey: string | null
  /**
   * When set and distinct from `sessionKey`, files written by this subagent also propagate to `parentSessionKey` for
   * the parent session's `Stop` check while this subagent's own `Stop` checks only its own `sessionKey`.
   */
  readonly parentSessionKey?: string | null
}

export interface BriefingInput {
  readonly mode: BriefingMode
  readonly root: string
  readonly files: readonly string[]
  readonly adrFiles: readonly string[]
  readonly shown: ReadonlySet<string>
  readonly isShell: boolean
  /** The files were seen in part (a shell read or a content search), not opened whole: scoped rules come compact. */
  readonly partial?: boolean
  /** Of `files`, those only a content search printed lines of. */
  readonly searchFiles?: readonly string[]
  /** Of `files`, those a shell command showed as its one file (see `HarnessContext.nativeRulesOnShellView`). */
  readonly viewedWhole?: readonly string[]
  readonly ctx: HarnessContext
}

export interface BriefingContribution {
  readonly items: PendingItem[]
  readonly silentShownKeys: string[]
}

export interface BriefingRenderOptions {
  readonly mode?: BriefingMode
  readonly rel?: string
  /** The agent's shown set before this output: once-per-agent guidance already in it is not repeated. */
  readonly shown?: ReadonlySet<string>
  /** The items were queued by an earlier call and are told after an unrelated one: a read header says so. */
  readonly earlier?: boolean
}

export interface BriefingSource {
  readonly id: string
  readonly appliesOn: readonly BriefingMode[]
  collect(input: BriefingInput): BriefingContribution
  render(items: readonly PendingItem[], ctx: HarnessContext, opts?: BriefingRenderOptions): string | null
  /** A short stand-in for an item whose rendering alone passes the whole budget (a rule's path, not its body). */
  compact?(item: PendingItem): PendingItem
  /** Whether a shown-set key of this source stays through a compaction (what the harness restores itself). */
  keepsAfterCompaction?(key: string): boolean
}

/**
 * What is left of one hook output's budget (`HarnessContext.budget`): every briefing, pause, shell-change message and
 * reminder in that output together.
 */
export class Budget {
  /** The whole budget this output started with. */
  readonly total: number
  remaining: number

  constructor(total: number) {
    this.total = total
    this.remaining = total
  }

  /** Charges `text` plus the line that joins it to the rest of the output. */
  spend(text: string | null): void {
    if (text) this.remaining -= text.length + 1
  }
}

export interface Fitted {
  /** Items rendered, in order (an oversized one in its compact form). */
  readonly items: PendingItem[]
  /** Items left out, as given: the next whole one would have passed the limit. */
  readonly rest: PendingItem[]
  readonly text: string | null
}

/** True when `item` shares a key with `keys` or names a record (`data.record`) that `keys` already covers in full. */
export function supersededBy(item: PendingItem, keys: ReadonlySet<string>): boolean {
  return item.keys.some((k) => keys.has(k)) || (typeof item.data.record === "string" && keys.has(item.data.record))
}

/**
 * Marks `silentShownKeys` in `state.shown` and appends unseen, non-duplicate `items` to `state.pending`.
 */
export function enqueue(
  state: SessionState,
  items: readonly PendingItem[],
  silentShownKeys: readonly string[] = [],
): void {
  const shown = new Set(state.shown)
  for (const key of silentShownKeys) shown.add(key)
  state.shown = [...shown]

  if (silentShownKeys.length > 0 && state.pending.some((p) => supersededBy(p, shown))) {
    state.pending = state.pending.filter((p) => !supersededBy(p, shown))
  }

  const queuedKeys = new Set<string>()
  for (const existing of state.pending) {
    for (const key of existing.keys) queuedKeys.add(key)
  }

  const addedKeys = new Set<string>()
  for (const item of items) {
    if (supersededBy(item, shown) || supersededBy(item, queuedKeys)) continue
    state.pending.push(item)
    for (const k of item.keys) {
      queuedKeys.add(k)
      addedKeys.add(k)
    }
  }
  if (
    addedKeys.size > 0 &&
    state.pending.some((p) => typeof p.data.record === "string" && addedKeys.has(p.data.record))
  ) {
    state.pending = state.pending.filter((p) => !(typeof p.data.record === "string" && addedKeys.has(p.data.record)))
  }
}

/** `items` with no key in `shown`, minus later items sharing a key with an earlier one. Pure. */
export function unseen(items: readonly PendingItem[], shown: ReadonlySet<string>): PendingItem[] {
  const taken = new Set<string>()
  const out: PendingItem[] = []
  for (const item of items) {
    if (supersededBy(item, shown) || supersededBy(item, taken)) continue
    for (const k of item.keys) taken.add(k)
    out.push(item)
  }
  return out
}

/**
 * Renders surviving items across all registered `BriefingSource`s in source order,
 * partitioning items by `source.id` so independent sources never collide. Once-per-agent guidance one source tells
 * (its items' `marks`) is passed on as shown to the next, so one output carries it once.
 */
export function renderBriefing(
  items: readonly PendingItem[],
  sources: readonly BriefingSource[],
  ctx: HarnessContext,
  opts?: BriefingRenderOptions,
): string | null {
  if (items.length === 0) return null
  const told = new Set(opts?.shown ?? [])
  const sections: string[] = []
  for (const source of sources) {
    const mine = items.filter((i) => i.sourceId === source.id)
    if (mine.length === 0) continue
    const rendered = source.render(mine, ctx, { ...opts, shown: told })
    if (!rendered) continue
    sections.push(rendered)
    for (const item of mine) item.marks?.forEach((k) => told.add(k))
  }
  return sections.length > 0 ? sections.join("\n") : null
}

/**
 * Takes `items` in order while their rendering stays within `limit` characters, stopping at the first item that would
 * pass it; the rest are left out whole. An item whose rendering alone passes the `whole` budget is taken in its
 * source's compact form. With nothing taken yet and a whole budget to fill, the first item is taken even if it still
 * passes, so the queue never stalls. Pure: marks nothing.
 */
export function fitItems(
  items: readonly PendingItem[],
  sources: readonly BriefingSource[],
  render: (items: readonly PendingItem[]) => string | null,
  limit: number,
  whole: number,
): Fitted {
  const taken: PendingItem[] = []
  let text: string | null = null
  let i = 0
  for (; i < items.length; i++) {
    let item = items[i]
    const alone = render([item])
    if (alone !== null && alone.length > whole) {
      item = sources.find((s) => s.id === item.sourceId)?.compact?.(item) ?? item
    }
    const next = render([...taken, item])
    if (next !== null && next.length > limit && (taken.length > 0 || limit < whole)) break
    taken.push(item)
    if (next !== null) text = next
  }
  return { items: taken, rest: items.slice(i), text }
}

/**
 * Marks `rendered` shown (keys and marks), drops every queued item already shown, and queues `rest` behind what is left.
 */
export function settle(state: SessionState, rendered: readonly PendingItem[], rest: readonly PendingItem[] = []): void {
  const shown = new Set(state.shown)
  let added = false
  for (const item of rendered) {
    for (const k of [...item.keys, ...(item.marks ?? [])]) {
      if (shown.has(k)) continue
      shown.add(k)
      added = true
    }
  }
  if (added) state.shown = [...shown]
  if (state.pending.some((p) => supersededBy(p, shown))) {
    state.pending = state.pending.filter((p) => !supersededBy(p, shown))
  }
  enqueue(state, rest)
}

/**
 * Renders the unseen `items` in order under `budget` (less `reserve`), marks what was rendered shown, queues the rest
 * unmarked, and charges the budget. Returns the text, or `null` if nothing rendered.
 */
export function deliver(
  state: SessionState,
  items: readonly PendingItem[],
  sources: readonly BriefingSource[],
  render: (items: readonly PendingItem[]) => string | null,
  budget: Budget,
  reserve = 0,
): string | null {
  const candidates = unseen(items, new Set(state.shown))
  if (candidates.length === 0) return null
  const fitted = fitItems(candidates, sources, render, budget.remaining - reserve, budget.total)
  settle(state, fitted.items, fitted.rest)
  budget.spend(fitted.text)
  return fitted.text
}

/**
 * Drains `state.pending` in order under `budget` (less `reserve`): renders what fits, marks only that shown, and
 * leaves the rest queued, unmarked. Already-shown queued items are dropped. Returns the briefing or `null`. On an
 * inline harness the queue holds what earlier outputs could not fit, so its read headers say "files read earlier".
 */
export function flush(
  state: SessionState,
  sources: readonly BriefingSource[],
  ctx: HarnessContext,
  budget: Budget = new Budget(ctx.budget),
  reserve = 0,
): string | null {
  if (state.pending.length === 0) return null
  const shown = new Set(state.shown)
  const queue = unseen(state.pending, shown)
  if (queue.length === 0) {
    state.pending = []
    return null
  }
  const earlier = ctx.delivery === "inline"
  const fitted = fitItems(
    queue,
    sources,
    (items) => renderBriefing(items, sources, ctx, { shown, ...(earlier ? { earlier } : {}) }),
    budget.remaining - reserve,
    budget.total,
  )
  settle(state, fitted.items)
  // Keep the queue's order and drop key-duplicates `unseen` skipped.
  state.pending = [...fitted.rest]
  budget.spend(fitted.text)
  return fitted.text
}
