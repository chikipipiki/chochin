// Briefing interfaces and queue helpers (enqueue, claimUnseen, renderBriefing, flush) shared across all briefing sources.
import type { PendingItem, SessionState } from "./state.ts"

export type HarnessName = "claude" | "agy"
export type HookEvent = "session-start" | "pre-edit" | "post-read" | "pre-invocation" | "stop"
export type DeliveryMode = "inline" | "deferred"
export type BriefingMode = "read" | "edit"

export interface HarnessContext {
  readonly harness: HarnessName
  readonly cliCmd: string
  readonly skillName: string
  readonly delivery: DeliveryMode
  readonly nativeRuleDirs: readonly string[]
}

export interface SessionScope {
  readonly agentKey: string | null
  readonly sessionKey: string | null
}

export interface BriefingInput {
  readonly mode: BriefingMode
  readonly root: string
  readonly files: readonly string[]
  readonly adrFiles: readonly string[]
  readonly shown: ReadonlySet<string>
  readonly isShell: boolean
  readonly ctx: HarnessContext
}

export interface BriefingContribution {
  readonly items: PendingItem[]
  readonly silentShownKeys: string[]
}

export interface BriefingRenderOptions {
  readonly mode?: BriefingMode
  readonly rel?: string
}

export interface BriefingSource {
  readonly id: string
  readonly appliesOn: readonly BriefingMode[]
  collect(input: BriefingInput): BriefingContribution
  render(items: readonly PendingItem[], ctx: HarnessContext, opts?: BriefingRenderOptions): string | null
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

  const queuedKeys = new Set<string>()
  for (const existing of state.pending) {
    for (const key of existing.keys) queuedKeys.add(key)
  }

  for (const item of items) {
    if (item.keys.some((k) => shown.has(k) || queuedKeys.has(k))) continue
    state.pending.push(item)
    for (const k of item.keys) queuedKeys.add(k)
  }
}

/**
 * Filters `items` to those with no key already in `state.shown`, adding all surviving keys to `state.shown`.
 */
export function claimUnseen(state: SessionState, items: readonly PendingItem[]): PendingItem[] {
  if (items.length === 0) return []
  const shown = new Set<string>(state.shown)
  const surviving: PendingItem[] = []
  for (const item of items) {
    if (item.keys.some((k) => shown.has(k))) continue
    for (const k of item.keys) shown.add(k)
    surviving.push(item)
  }
  if (surviving.length > 0) state.shown = [...shown]
  return surviving
}

/**
 * Renders surviving items across all registered `BriefingSource`s in source order,
 * partitioning items by `source.id` so independent sources never collide.
 */
export function renderBriefing(
  items: readonly PendingItem[],
  sources: readonly BriefingSource[],
  ctx: HarnessContext,
  opts?: BriefingRenderOptions,
): string | null {
  if (items.length === 0) return null
  const sections: string[] = []
  for (const source of sources) {
    const mine = items.filter((i) => i.sourceId === source.id)
    if (mine.length === 0) continue
    const rendered = source.render(mine, ctx, opts)
    if (rendered) sections.push(rendered)
  }
  return sections.length > 0 ? sections.join("\n") : null
}

/**
 * Drains `state.pending` against `state.shown`, deduplicates surviving items, moves their keys into
 * `state.shown`, clears `state.pending`, and returns the rendered briefing string (or `null` if empty).
 */
export function flush(
  state: SessionState,
  sources: readonly BriefingSource[],
  ctx: HarnessContext,
): string | null {
  if (state.pending.length === 0) return null
  const surviving = claimUnseen(state, state.pending)
  state.pending = []
  return surviving.length > 0 ? renderBriefing(surviving, sources, ctx) : null
}
