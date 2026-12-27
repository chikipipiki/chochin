// Harness-agnostic lifecycle hook orchestrator driven by pluggable BriefingSources and StopChecks.
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { BRIEFING_DEFAULTS, CONFIG_FILE, DEFAULT_RECORDS, findRoot, locate, readConfig } from "../core/config.ts"
import { git, ignoredPaths } from "../core/git.ts"
import { readCommands } from "../core/usage.ts"
import { applicableTo } from "../records/match.ts"
import { RecordRepository } from "../records/repository.ts"
import {
  Budget,
  deliver,
  enqueue,
  fitItems,
  flush,
  renderBriefing,
  settle,
  supersededBy,
  unseen,
  type BriefingMode,
  type BriefingRenderOptions,
  type BriefingSource,
  type HarnessContext,
  type SessionScope,
} from "./briefing.ts"
import type { PreparedStopCheck, StopCheck } from "./checks/base.ts"
import { LongCommentStopCheck } from "./checks/comments.ts"
import { LintStopCheck } from "./checks/lint.ts"
import { parsePowerShellCommand } from "./powershell.ts"
import { parseShellCommand } from "./shell.ts"
import { changedSince, commandRoots, fileTimes } from "./snapshot.ts"
import { AdrBriefingSource, recordKey, staleKey } from "./sources/adr.ts"
import { ScopedRuleBriefingSource } from "./sources/rules.ts"
import {
  FileSessionStore,
  filesNoted,
  noteFiles,
  noteKnown,
  seen,
  type ISessionStore,
  type PendingItem,
  type SessionState,
  type ShellSnapshot,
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
  /** The shell `shellCommand` is written for: POSIX (the default) or PowerShell. */
  shellKind?: ShellKind
  /** `files` are those a content search printed lines of, not files opened whole. */
  search?: boolean
  /** What the shell command printed (`""` for nothing, undefined when unknown): names the files a search read. */
  shellOutput?: string
  /** The shell command failed: it showed no record whole, so none it names (`chochin show`, `cat`) is marked known. */
  failed?: boolean
  /** An unquoted `**\/` in `shellCommand` spans directories in the agent's shell (zsh). */
  globstar?: boolean
  /** The base directory for relative paths, from the harness; left out, a relative path names nothing. */
  cwd?: string
  /** The hook output's budget, when the same output also carries a post-shell message. */
  budget?: Budget
}

export type ShellKind = "posix" | "powershell"

export interface PreEditParams {
  scope: SessionScope
  files: readonly string[]
  /** The base directory for relative paths, from the harness; left out, a relative path names nothing. */
  cwd?: string
}

export interface PreEditDecision {
  deny: boolean
  reason: string
  /** Inline harnesses: one line per file written for the first time, naming the records in force. */
  context?: string
}

export interface PreShellParams {
  scope: SessionScope
  command: string
  toolUseId: string | null
  /** The base directory for relative paths, from the harness; left out, a relative path names nothing. */
  cwd?: string
}

export interface DeniedShellParams {
  scope: SessionScope
  toolUseId: string | null
}

export interface PostShellParams {
  scope: SessionScope
  toolUseId: string | null
  /** The harness turns the returned `block` into a blocking message for this call: its header says why it blocks. */
  blocks?: boolean
  /** The hook output's budget, shared with the read briefing that follows in the same output. */
  budget?: Budget
}

export interface PostShellResult {
  /** Inline harnesses: unseen records or stale markers for the files the command changed. */
  block: string | null
  /** Inline harnesses: queued items, then first-write reminders for changed files whose records were already shown. */
  context: string | null
}

export interface BackgroundShellParams {
  scope: SessionScope
  toolUseId: string | null
  /** The harness's id for the command now running in the background. */
  taskId: string
}

export interface ShellCallParams {
  scope: SessionScope
  toolUseId: string | null
  /** The harness's id for a command that went on running in the background: compared at the first Stop after it ends. */
  taskId?: string | null
  command: string
  shellKind?: ShellKind
  /** What the command printed: `""` for nothing, undefined when unknown. */
  output?: string
  /** The command failed (it exited non-zero, or the harness reports an error): no record it names is marked known. */
  failed?: boolean
  /** The harness turns the returned `block` into a blocking message for this call (see `PostShellParams.blocks`). */
  blocks?: boolean
  /** An unquoted `**\/` spans directories in the agent's shell (zsh). */
  globstar?: boolean
  /** The base directory for relative paths, from the harness; left out, a relative path names nothing. */
  cwd?: string
}

/** What a finished shell call tells, inline harnesses only (a deferred harness gets it queued for its next turn). */
export interface ShellCallResult {
  /** Unseen records or stale markers for the files the command changed: a blocking message where the harness has one. */
  block: string | null
  /** Queued items, then first-write reminders for changed files whose records were already shown. */
  notes: string | null
  /** The read briefing for what the command showed. */
  briefing: string | null
}

export interface PreInvocationParams {
  scope: SessionScope
}

export interface StopParams {
  scope: SessionScope
  workspaceDirs: readonly string[]
  /**
   * This Stop follows one a Stop hook blocked: without `stopTurnKey` it does not block again, and what it finds is
   * queued. With `stopTurnKey` it is not read: the turn's signature (`lastStopBlock`) stops a repeat block instead.
   */
  alreadyContinuing?: boolean
  /** False when the agent is not handing back (its turn ended some other way, such as an error): nothing blocks. */
  handover?: boolean
  /**
   * False when the harness says some of the agent's work is still running: its held foreground shell start times
   * (calls with no post hook yet) are kept, since one may still be running. Otherwise a Stop means none of the
   * agent's tool calls is in flight, and they are compared (a call cut off, such as one the user cancelled).
   */
  idle?: boolean
  /** A key naming the user's turn, where the harness gives one: a Stop blocks once per key and set of dirty repos. */
  stopTurnKey?: string
  /**
   * Ids of background tasks the harness lists as still running. Given (even empty), every kept background start time
   * not in it is compared now; left out, the harness does not report background tasks and none is compared.
   */
  runningTasks?: readonly string[]
}

export interface StopDecision {
  block: boolean
  reason: string
}

const NOTES_SOURCE_ID = "chochin-notes"
const SHELL_SOURCE_ID = "chochin-shell"
/**
 * Pre-shell start times an agent holds at most; past it the oldest are dropped uncompared. They never expire by age:
 * one whose post hook never came (the call was cut off) is compared at the agent's next Stop, however late.
 */
const MAX_SNAPSHOTS = 16
/** Background start times wait for their task to end at most this long, and at most this many are kept. */
const BACKGROUND_TTL_MS = 24 * 60 * 60 * 1000
const MAX_BACKGROUND = 32
/** Files named in one shell-change message or reminded in one call; the rest wait for a later write. */
const MAX_LISTED_FILES = 10

/**
 * Renders engine-made notes (first-write reminders, mass-change lines) as their text; never collects.
 * Registered after the caller's sources so queued notes flush on deferred harnesses too.
 */
class NoteSource implements BriefingSource {
  readonly id = NOTES_SOURCE_ID
  readonly appliesOn: readonly BriefingMode[] = []

  collect(): { items: PendingItem[]; silentShownKeys: string[] } {
    return { items: [], silentShownKeys: [] }
  }

  /**
   * A reminder names only the records not yet named for this agent (`opts.shown`) or by an earlier note in the same
   * output, and counts the others; one left with none to name renders nothing.
   */
  render(items: readonly PendingItem[], _ctx?: HarnessContext, opts: BriefingRenderOptions = {}): string | null {
    const told = new Set(opts.shown ?? [])
    const lines: string[] = []
    for (const item of items) {
      const { rel, names, line } = item.data
      if (typeof line === "string") {
        lines.push(line)
        continue
      }
      if (typeof rel !== "string" || !Array.isArray(names)) continue
      const all = names.filter(
        (n): n is Named => n !== null && typeof n === "object" && typeof n.mark === "string" && typeof n.name === "string",
      )
      const fresh = all.filter((n) => !told.has(n.mark))
      all.forEach((n) => told.add(n.mark))
      if (fresh.length === 0) continue
      // CHOCHIN briefed-in-proportion-across-harnesses: the count keeps a short list from reading as all that applies.
      const earlier = all.length - fresh.length
      const more = earlier > 0 ? ` (+${earlier} named earlier)` : ""
      lines.push(`${rel}: records in force: ${fresh.map((n) => n.name).join(", ")}${more}.`)
    }
    return lines.length > 0 ? lines.join("\n") : null
  }
}

/** A record a first-write reminder names: its shown-set mark and how it is named. */
interface Named {
  mark: string
  name: string
}

/** Shown-set mark: the record `slug` was named in a first-write reminder for this agent. */
function namedKey(root: string, slug: string): string {
  return seen(root, `named:${slug}`)
}

/**
 * The first-write reminder for `rel` (write key `key`) over every record in force, `names`: it names those not yet
 * named and counts the rest; their marks are set when it renders.
 */
function reminderNote(key: string, rel: string, names: readonly Named[]): PendingItem {
  return {
    sourceId: NOTES_SOURCE_ID,
    keys: [key],
    marks: names.map((n) => n.mark),
    data: { rel, names: names.map((n) => ({ mark: n.mark, name: n.name })) },
  }
}

/** A queued mass-change line (see `massChange`); `id` names the comparison it came from, so each line is told once. */
function massChangeNote(byRoot: ReadonlyMap<string, readonly string[]>, id: string, line: string): PendingItem {
  const [root] = byRoot.keys()
  return { sourceId: NOTES_SOURCE_ID, keys: [seen(root, `mass:${id}`)], data: { line } }
}

function asItem(raw: unknown): PendingItem | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.sourceId !== "string") return null
  if (!Array.isArray(obj.keys) || !obj.keys.every((k) => typeof k === "string")) return null
  if (obj.data === null || typeof obj.data !== "object" || Array.isArray(obj.data)) return null
  const marks = Array.isArray(obj.marks) ? obj.marks.filter((k): k is string => typeof k === "string") : []
  return {
    sourceId: obj.sourceId,
    keys: obj.keys as string[],
    ...(marks.length > 0 ? { marks } : {}),
    data: obj.data as Record<string, unknown>,
  }
}

/**
 * An edit-source item told as part of a shell-change message for the files in `label` (changed by a command that ran
 * in the background when `background`; told as a blocking message when `blocking`); same keys as the item.
 */
function shellChange(
  item: PendingItem,
  label: string,
  { background = false, blocking = false }: { background?: boolean; blocking?: boolean } = {},
): PendingItem {
  return {
    sourceId: SHELL_SOURCE_ID,
    keys: item.keys,
    ...(item.marks ? { marks: item.marks } : {}),
    data: {
      label,
      ...(background ? { background: true } : {}),
      ...(blocking ? { blocking: true } : {}),
      item: { sourceId: item.sourceId, keys: [...item.keys], ...(item.marks ? { marks: [...item.marks] } : {}), data: item.data },
    },
  }
}

/**
 * Renders shell-change items as one message per changed-files label, through the edit sources. The items are
 * queued unmarked like any other, so a message that does not fit (or waits for agy's next turn) is marked shown
 * only when rendered.
 */
class ShellChangeSource implements BriefingSource {
  readonly id = SHELL_SOURCE_ID
  readonly appliesOn: readonly BriefingMode[] = []
  private readonly editSources: readonly BriefingSource[]

  constructor(editSources: readonly BriefingSource[]) {
    this.editSources = editSources
  }

  collect(): { items: PendingItem[]; silentShownKeys: string[] } {
    return { items: [], silentShownKeys: [] }
  }

  render(items: readonly PendingItem[], ctx: HarnessContext, opts: BriefingRenderOptions = {}): string | null {
    const byLabel = new Map<string, { label: string; background: boolean; blocking: boolean; inner: PendingItem[] }>()
    for (const item of items) {
      const inner = asItem(item.data.item)
      if (!inner) continue
      const label = typeof item.data.label === "string" ? item.data.label : "files"
      const background = item.data.background === true
      const blocking = item.data.blocking === true
      const key = `${background ? "bg" : "fg"}${blocking ? "!" : ""}\0${label}`
      const group = byLabel.get(key) ?? { label, background, blocking, inner: [] }
      group.inner.push(inner)
      byLabel.set(key, group)
    }
    // Guidance told in one message is not repeated in the next.
    const told = new Set(opts.shown ?? [])
    const parts: string[] = []
    for (const { label, background, blocking, inner } of byLabel.values()) {
      const text = renderShellChange(inner, this.editSources, ctx, label, { background, blocking, shown: told })
      if (text === null) continue
      parts.push(text)
      for (const item of inner) item.marks?.forEach((k) => told.add(k))
    }
    return parts.length > 0 ? parts.join("\n") : null
  }
}

/** Shown-set key marking that `rel` got its first-write reminder (or pause) for this agent. */
function writeKey(root: string, rel: string): string {
  return seen(root, `write:${rel}`)
}

function markShown(state: SessionState, keys: readonly string[]): void {
  if (keys.length === 0) return
  const shown = new Set(state.shown)
  if (keys.every((k) => shown.has(k))) return
  for (const k of keys) shown.add(k)
  state.shown = [...shown]
}

/** Removes the pre-shell entry `id` from `state.shell`, returning it. */
function takeSnapshot(state: SessionState, id: string): ShellSnapshot | null {
  const snap = state.shell?.[id]
  if (!snap) return null
  const { [id]: _taken, ...rest } = state.shell ?? {}
  if (Object.keys(rest).length > 0) state.shell = rest
  else delete state.shell
  return snap
}

/**
 * Repo-relative paths changed since each snapshot's start time in each of its roots, unioned per root and sorted. One
 * listing per root serves every snapshot (files changed since any of their times are those since the earliest);
 * unreadable repos report none.
 */
function compareRoots(snapshots: readonly ShellSnapshot[]): Map<string, string[]> {
  const since = new Map<string, number>()
  for (const { at, roots } of snapshots) {
    for (const root of roots) since.set(root, Math.min(since.get(root) ?? at, at))
  }
  const byRoot = new Map<string, string[]>()
  for (const [root, at] of since) {
    try {
      const changed = changedSince(root, at, fileTimes(root))
      if (changed.length > 0) byRoot.set(root, changed)
    } catch {
      // A repo git cannot read now reports no changes.
    }
  }
  return byRoot
}

/**
 * The one line told instead of records when a shell comparison found more changed files than the lowest
 * `briefing.mass-change` among their repos (most likely another session's work), or null under it. Such files are
 * neither briefed nor noted as the session's own, and their records are not marked shown: each file's first edit
 * still pauses.
 */
function massChange(byRoot: ReadonlyMap<string, readonly string[]>, ctx: HarnessContext): string | null {
  let count = 0
  let limit = Number.POSITIVE_INFINITY
  for (const [root, rels] of byRoot) {
    count += rels.length
    let own = BRIEFING_DEFAULTS.massChange
    try {
      own = readConfig(root).config.briefing.massChange
    } catch {
      // An unreadable config keeps the default.
    }
    limit = Math.min(limit, own)
  }
  if (count <= limit) return null
  return `${count} files changed while your command ran, probably another session; \`${ctx.cliCmd} for <path>\` if any are yours.`
}

function listLabel(rels: readonly string[]): string {
  if (rels.length <= MAX_LISTED_FILES) return rels.join(", ")
  return `${rels.slice(0, MAX_LISTED_FILES).join(", ")} and ${rels.length - MAX_LISTED_FILES} more`
}

/**
 * Where `chochin` is not a command in the agent's shell, the line telling the agent to run `cliCmd` for it: chochin's
 * own output (hints, lint lines) and its skill say `chochin …`.
 */
function cliAlias(ctx: HarnessContext): string[] {
  if (ctx.cliOnPath) return []
  return [
    `\`chochin\` is not a command in this shell: wherever chochin's output or the ${ctx.skillName} skill says \`chochin <args>\`, run \`${ctx.cliCmd} <args>\`.`,
  ]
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
    const editSources = sources.filter((s) => s.appliesOn.includes("edit"))
    this.sources = [...sources, new ShellChangeSource(editSources), new NoteSource()]
    this.stopChecks = stopChecks
  }

  /**
   * Renders `items` through every source for the agent whose state is `state`; `earlier` when they are an inline
   * harness's queue, told after an unrelated call.
   */
  private renderAll(
    items: readonly PendingItem[],
    ctx: HarnessContext,
    state: SessionState,
    earlier = false,
  ): string | null {
    return renderBriefing(items, this.sources, ctx, { shown: new Set(state.shown), ...(earlier ? { earlier } : {}) })
  }

  /** Flushes the agent's queue under `budget`, without taking the lock when the queue is empty. */
  private flushQueued(scope: SessionScope, ctx: HarnessContext, budget: Budget): string | null {
    if (this.store.read(scope.agentKey).pending.length === 0) return null
    return this.store.update(scope.agentKey, (state) => flush(state, this.sources, ctx, budget))
  }

  /**
   * Inline delivery of `items` behind the agent's queue under one `budget`: queued items first (they waited longest),
   * keeping room for at least the first of `items`, then `items`. Marks only what is rendered; the rest stay queued.
   */
  private queuedThen(
    state: SessionState,
    items: readonly PendingItem[],
    ctx: HarnessContext,
    budget: Budget,
  ): string | null {
    const render = (xs: readonly PendingItem[]): string | null => this.renderAll(xs, ctx, state)
    const fresh = unseen(items, new Set(state.shown))
    const first = fitItems(fresh.slice(0, 1), this.sources, render, budget.total, budget.total)
    const queued = flush(state, this.sources, ctx, budget, first.text ? first.text.length + 1 : 0)
    const own = deliver(state, fresh, this.sources, render, budget)
    return [queued, own].filter(Boolean).join("\n") || null
  }

  /**
   * The pre-edit pause under one budget: queued items first (they waited longest), then the pause's records, keeping
   * room for at least the first of those. Queued copies of the pause's records give way to the pause. Marks shown
   * only what is rendered; the pause's leftovers are queued. Returns null, marking nothing, if no pause item renders.
   */
  private pause(
    state: SessionState,
    items: readonly PendingItem[],
    editSources: readonly BriefingSource[],
    ctx: HarnessContext,
    rel: string,
  ): string | null {
    const budget = new Budget(ctx.budget)
    const keys = new Set(items.flatMap((i) => i.keys))
    const told = new Set(state.shown)
    const renderPause = (xs: readonly PendingItem[]): string | null =>
      renderBriefing(xs, editSources, ctx, { mode: "edit", rel, shown: told })
    const queue = unseen(
      state.pending.filter((p) => !supersededBy(p, keys)),
      new Set(state.shown),
    )
    const first = fitItems(items.slice(0, 1), editSources, renderPause, budget.total, budget.total)
    const queued = fitItems(
      queue,
      this.sources,
      (xs) => this.renderAll(xs, ctx, state, ctx.delivery === "inline"),
      budget.remaining - ((first.text?.length ?? 0) + 1),
      budget.total,
    )
    budget.spend(queued.text)
    // Guidance the queued items just told is not repeated in the pause.
    for (const item of queued.items) item.marks?.forEach((k) => told.add(k))
    const paused = fitItems(items, editSources, renderPause, budget.remaining, budget.total)
    if (paused.items.length === 0 || paused.text === null) return null
    state.pending = state.pending.filter((p) => !supersededBy(p, keys))
    settle(state, [...queued.items, ...paused.items], paused.rest)
    return [queued.text, paused.text].filter(Boolean).join("\n")
  }

  /**
   * First-write reminders for files not yet reminded (or paused on) for this agent: one note per file naming the
   * records in force not yet named in a reminder for this agent (nor by an earlier note of this call), and silent keys
   * for files with none left. At most MAX_LISTED_FILES notes; the rest wait for a later write. A file with a record or
   * stale marker among `told` (a shell-change message's unseen items) gets no note: its write key is in `held`, to mark
   * once that message is told.
   */
  private reminders(
    byRoot: ReadonlyMap<string, readonly string[]>,
    shown: ReadonlySet<string>,
    told: ReadonlySet<string> = new Set(),
  ): { items: PendingItem[]; silent: string[]; held: string[] } {
    const items: PendingItem[] = []
    const silent: string[] = []
    const held: string[] = []
    const named = new Set<string>()
    for (const [root, rels] of byRoot) {
      const fresh = rels.filter((rel) => !shown.has(writeKey(root, rel)))
      if (fresh.length === 0) continue
      let records
      try {
        records = new RecordRepository(root).loadAll()
      } catch {
        continue
      }
      for (const rel of fresh) {
        if (items.length >= MAX_LISTED_FILES) break
        let names: Named[]
        try {
          const { applicable, stale } = applicableTo(root, records, [rel])
          const keys = [
            ...applicable.map(({ record }) => recordKey(root, record.slug)),
            ...stale.map(({ marker }) => staleKey(root, marker)),
          ]
          if (keys.some((k) => told.has(k))) {
            held.push(writeKey(root, rel))
            continue
          }
          names = applicable.map(({ record }) => ({
            mark: namedKey(root, record.slug),
            name:
              record.status === "undecided"
                ? `${record.slug} (${record.title}; undecided)`
                : `${record.slug} (${record.title})`,
          }))
        } catch {
          continue
        }
        // A file whose records were all named earlier gets no line: ten files written in one folder repeat no list.
        const fresh = names.filter((n) => !shown.has(n.mark) && !named.has(n.mark))
        if (fresh.length === 0) silent.push(writeKey(root, rel))
        else {
          fresh.forEach((n) => named.add(n.mark))
          items.push(reminderNote(writeKey(root, rel), rel, names))
        }
      }
    }
    return { items, silent, held }
  }

  /** Collects edit-mode items (records, stale markers) for `byRoot` against `shown`, isolating failures. */
  private editItems(
    byRoot: ReadonlyMap<string, readonly string[]>,
    shown: ReadonlySet<string>,
    ctx: HarnessContext,
  ): PendingItem[] {
    const editSources = this.sources.filter((s) => s.appliesOn.includes("edit"))
    const items: PendingItem[] = []
    for (const [root, rels] of byRoot) {
      for (const source of editSources) {
        try {
          items.push(
            ...source.collect({ mode: "edit", root, files: rels, adrFiles: rels, shown, isShell: false, ctx }).items,
          )
        } catch {
          // Isolate per-repo/source failures so other repos in the same tool call still get checked.
        }
      }
    }
    return items
  }

  /**
   * SessionStart handler: resets agent state on compaction, locates opted-in repos, and formats orientation.
   */
  onSessionStart({ scope, workspaceDirs, isCompact = false }: SessionStartParams, ctx: HarnessContext): string | null {
    // What a harness restores itself after a compaction (rules it had loaded) stays marked.
    if (isCompact) this.store.clearAgent(scope.agentKey, (key) => this.sources.some((s) => s.keepsAfterCompaction?.(key)))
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
        ...cliAlias(ctx),
      ].join("\n")
    }

    return [
      "These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:",
      ...listed(repos),
      inOne,
      `Targeted read commands, run as \`${ctx.cliCmd} -C <repo> <command>\` (\`${ctx.cliCmd} help\` lists every command):`,
      ...readCommands(`${ctx.cliCmd} -C <repo>`),
      ...cliAlias(ctx),
    ].join("\n")
  }

  /**
   * PostToolUse (Read / Shell) handler: extracts read files & known slugs, computes fresh briefings
   * outside the lock, then enqueues (and immediately flushes for inline adapters) inside one short lock.
   */
  onPostRead(
    {
      scope,
      files = [],
      shellCommand,
      shellKind = "posix",
      search = false,
      shellOutput,
      failed = false,
      globstar = false,
      cwd,
      budget: given,
    }: PostReadParams,
    ctx: HarnessContext,
  ): string | null {
    const budget = given ?? new Budget(ctx.budget)
    // With no base directory from the harness, a relative path names nothing.
    const baseCwd = cwd || null
    // Inline harnesses flush what earlier outputs could not fit, even when this call has nothing of its own.
    const queuedOnly = (): string | null => (ctx.delivery === "inline" ? this.flushQueued(scope, ctx, budget) : null)
    const allFiles: string[] = [...files]
    const knownByRoot = new Map<string, Set<string>>()
    const isShell = typeof shellCommand === "string" && shellCommand.length > 0
    // Files shown whole: a direct Read, or `cat`/`bat`/`less`/`more`/`Get-Content`. Only these make a record file known.
    let whole: ReadonlySet<string> = new Set(search ? [] : files)
    // Files only a search printed lines of, and files a shell command showed as its one file.
    let searched: ReadonlySet<string> = new Set(search ? files : [])
    let viewed: ReadonlySet<string> = new Set()

    if (isShell) {
      const parsed =
        shellKind === "powershell"
          ? parsePowerShellCommand(shellCommand, baseCwd)
          : parseShellCommand(shellCommand, baseCwd, { stdout: shellOutput, globstar })
      allFiles.push(...parsed.files)
      whole = parsed.wholeFiles
      searched = parsed.searchFiles
      viewed = parsed.viewedWhole
      // A failed call showed no record whole: what it names (`chochin show`, `cat` of a record file) stays unknown.
      if (!failed) {
        for (const [root, slugs] of parsed.knownSlugsByRoot) {
          const set = knownByRoot.get(root) ?? new Set<string>()
          slugs.forEach((s) => set.add(s))
          knownByRoot.set(root, set)
        }
      }
    }

    const byRoot = new Map<string, string[]>()
    const allByRoot = new Map<string, string[]>()
    const searchedByRoot = new Map<string, string[]>()
    const viewedByRoot = new Map<string, string[]>()
    const tag = (map: Map<string, string[]>, root: string, rel: string): void => {
      const rels = map.get(root) ?? []
      if (!rels.includes(rel)) rels.push(rel)
      map.set(root, rels)
    }
    for (const file of allFiles.filter(Boolean)) {
      const found = locate(baseCwd, file)
      if (!found) continue
      if (searched.has(file)) tag(searchedByRoot, found.root, found.rel)
      if (viewed.has(file)) tag(viewedByRoot, found.root, found.rel)
      let dir: string
      try {
        dir = readConfig(found.root).config.records
      } catch {
        continue
      }
      const recordMatch = found.rel.startsWith(`${dir}/`)
        ? found.rel.slice(dir.length + 1).match(/^([^/]+)\.md$/)
        : null
      // A record seen in part (Grep lines, `head`, `grep`, `sed -n`) is neither known nor briefed: the first edit under
      // it still pauses with its Decision.
      if (recordMatch && !whole.has(file)) continue
      const allRels = allByRoot.get(found.root) ?? []
      if (!allRels.includes(found.rel)) allRels.push(found.rel)
      allByRoot.set(found.root, allRels)

      if (recordMatch) {
        if (failed) continue
        const set = knownByRoot.get(found.root) ?? new Set<string>()
        set.add(recordMatch[1])
        knownByRoot.set(found.root, set)
      } else {
        const rels = byRoot.get(found.root) ?? []
        if (!rels.includes(found.rel)) rels.push(found.rel)
        byRoot.set(found.root, rels)
      }
    }

    for (const [root, rels] of allByRoot) {
      let ignored: Set<string>
      try {
        ignored = ignoredPaths(root, rels)
      } catch {
        // CHOCHIN hooks-fail-open: when git cannot say, every file is briefed.
        continue
      }
      if (ignored.size === 0) continue
      // A build output or dependency a search printed briefs nothing, as full-repo marker scans skip it too.
      const kept = rels.filter((rel) => !ignored.has(rel))
      if (kept.length > 0) allByRoot.set(root, kept)
      else allByRoot.delete(root)
      const adr = (byRoot.get(root) ?? []).filter((rel) => !ignored.has(rel))
      if (adr.length > 0) byRoot.set(root, adr)
      else byRoot.delete(root)
    }

    if (allByRoot.size === 0 && knownByRoot.size === 0) return queuedOnly()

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
            partial: isShell || search,
            searchFiles: searchedByRoot.get(root) ?? [],
            viewedWhole: viewedByRoot.get(root) ?? [],
            ctx,
          })
          computedItems.push(...contribution.items)
          silentShownKeys.push(...contribution.silentShownKeys)
        } catch {
          // Isolate per-repo/source failures so other repos in the same tool call still receive briefings.
        }
      }
    }

    if (computedItems.length === 0 && silentShownKeys.length === 0 && knownByRoot.size === 0) return queuedOnly()

    return this.store.update(scope.agentKey, (state) => {
      for (const [root, slugs] of knownByRoot) noteKnown(state, root, [...slugs])
      if (ctx.delivery !== "inline") {
        enqueue(state, computedItems, silentShownKeys)
        return null
      }
      enqueue(state, [], silentShownKeys)
      // Queued items first (under their own header), then this call's, in order under one budget: once one does not
      // fit, it and everything after it stay queued, unmarked.
      const queued = flush(state, this.sources, ctx, budget)
      if (state.pending.length > 0) {
        enqueue(state, computedItems)
        return queued
      }
      const own = deliver(state, computedItems, this.sources, (xs) => this.renderAll(xs, ctx, state), budget)
      return [queued, own].filter(Boolean).join("\n") || null
    })
  }

  /**
   * PreToolUse (Edit / Write) handler: pauses an edit once with applicable edit-mode briefings
   * (e.g. ADRs & stale markers, never scoped rules) if unseen; otherwise reminds once per file which records are in
   * force (inline as context, queued on deferred harnesses). Records written files and repos for Stop (not on a
   * pause: the re-sent edit records them), and clears any stale `lastStopBlock`.
   */
  onPreEdit({ scope, files, cwd }: PreEditParams, ctx: HarnessContext): PreEditDecision {
    const baseCwd = cwd || null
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
    const parentKey =
      scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null
    const parentSnapshot = parentKey ? this.store.read(parentKey) : null
    const shownSet = new Set<string>(agentSnapshot.shown)

    const editSources = this.sources.filter((s) => s.appliesOn.includes("edit"))
    const computedItems = this.editItems(byRoot, shownSet, ctx)
    const reminder =
      computedItems.length === 0 ? this.reminders(byRoot, shownSet) : { items: [], silent: [] }
    const writeKeys = [...byRoot].flatMap(([root, rels]) => rels.map((rel) => writeKey(root, rel)))

    const needsSessionUpdate =
      Boolean(sessionSnapshot.lastStopBlock) || [...byRoot].some(([root, rels]) => !filesNoted(sessionSnapshot, root, rels))
    const needsParentUpdate =
      parentSnapshot !== null &&
      (Boolean(parentSnapshot.lastStopBlock) || [...byRoot].some(([root, rels]) => !filesNoted(parentSnapshot, root, rels)))
    const needsAgentUpdate =
      computedItems.length > 0 || reminder.items.length > 0 || reminder.silent.length > 0

    if (!needsSessionUpdate && !needsAgentUpdate && !needsParentUpdate) return { deny: false, reason: "" }

    // A paused edit has not written its file (and may never be sent again): only the re-sent edit notes it as the
    // session's own for Stop's comment check.
    const updateSession = (state: SessionState, paused: boolean): void => {
      if (!paused) for (const [root, rels] of byRoot) noteFiles(state, root, rels)
      delete state.lastStopBlock
    }
    const relLabel = [...byRoot.values()].flat().join(", ")
    type Outcome = { reason: string | null; context: string | null }
    const updateAgent = (state: SessionState): Outcome => {
      const surviving = unseen(computedItems, new Set(state.shown))
      if (surviving.length > 0) {
        const reason = this.pause(state, surviving, editSources, ctx, relLabel)
        // The pause just listed the records for these files: no reminder on the retry.
        if (reason) markShown(state, writeKeys)
        return { reason, context: null }
      }
      markShown(state, reminder.silent)
      if (ctx.delivery === "inline") {
        // Queued items first, keeping room for at least the first reminder; both reach the model as context.
        return { reason: null, context: this.queuedThen(state, reminder.items, ctx, new Budget(ctx.budget)) }
      }
      enqueue(state, reminder.items)
      return { reason: null, context: null }
    }

    let outcome: Outcome = { reason: null, context: null }
    if (scope.agentKey === scope.sessionKey) {
      outcome = this.store.update(scope.agentKey, (state) => {
        const result = updateAgent(state)
        updateSession(state, result.reason !== null)
        return result
      })
    } else {
      if (needsAgentUpdate) outcome = this.store.update(scope.agentKey, updateAgent)
      const paused = outcome.reason !== null
      if (needsSessionUpdate) this.store.update(scope.sessionKey, (state) => updateSession(state, paused))
    }
    if (outcome.reason === null && parentKey && needsParentUpdate) {
      this.store.update(parentKey, (state) => updateSession(state, false))
    }

    const { reason, context } = outcome
    if (reason) return { deny: true, reason }
    return context ? { deny: false, reason: "", context } : { deny: false, reason: "" }
  }

  /**
   * PreToolUse (shell) handler: stores the time, and the opted-in repos in play (the cwd's, the session's, and those of
   * paths in the command), keyed by the tool call id; runs no git. Never blocks; without an id or a repo it does
   * nothing.
   */
  onPreShell({ scope, command, toolUseId, cwd }: PreShellParams): void {
    if (!toolUseId || !scope.agentKey) return
    const at = Date.now()
    const baseCwd = cwd || null
    const roots = new Set<string>()
    const cwdRoot = baseCwd ? findRoot(baseCwd) : null
    if (cwdRoot) roots.add(cwdRoot)
    for (const root of this.store.read(scope.sessionKey).roots) {
      if (existsSync(join(root, CONFIG_FILE))) roots.add(root)
    }
    for (const root of commandRoots(command, baseCwd)) roots.add(root)
    if (roots.size === 0) return

    this.store.update(scope.agentKey, (state) => {
      const kept = Object.entries(state.shell ?? {})
        .sort(([, a], [, b]) => b.at - a.at)
        .slice(0, MAX_SNAPSHOTS - 1)
      state.shell = { ...Object.fromEntries(kept), [toolUseId]: { at, roots: [...roots] } }
    })
  }

  /**
   * A shell call refused before it ran (Claude Code's auto-mode classifier): drops its pre-shell time uncompared, as the
   * command changed nothing. Held on, it would be compared at the next Stop and charged with whatever changed since. A
   * call the user refuses at the permission prompt sends no such event: its time is compared at Stop.
   */
  onShellDenied({ scope, toolUseId }: DeniedShellParams): void {
    if (!toolUseId || !scope.agentKey) return
    if (!this.store.read(scope.agentKey).shell?.[toolUseId]) return
    this.store.update(scope.agentKey, (state) => takeSnapshot(state, toolUseId))
  }

  /**
   * PostToolUse (shell) handler: the files in the tool call's roots that changed since its pre-shell time become this
   * session's files (Stop); unseen records or stale markers for them are returned as a block message (queued on
   * deferred harnesses), and the changed files with none get first-write reminders. Drops the stored time. The
   * session's files are noted before anything is marked shown, so a failure there loses no rendered text.
   */
  onPostShell({ scope, toolUseId, blocks = false, budget: given }: PostShellParams, ctx: HarnessContext): PostShellResult {
    const budget = given ?? new Budget(ctx.budget)
    const none: PostShellResult = { block: null, context: null }
    if (!toolUseId || !scope.agentKey) return none
    const snapshot: ShellSnapshot | undefined = this.store.read(scope.agentKey).shell?.[toolUseId]
    if (!snapshot) return none

    const byRoot = compareRoots([snapshot])
    const dropSnapshot = (state: SessionState): void => {
      takeSnapshot(state, toolUseId)
    }
    if (byRoot.size === 0) {
      this.store.update(scope.agentKey, dropSnapshot)
      return none
    }
    const folded = massChange(byRoot, ctx)
    if (folded) {
      // CHOCHIN briefed-in-proportion-across-harnesses: a mass change briefs no record and is not noted as the session's.
      return this.store.update(scope.agentKey, (state): PostShellResult => {
        dropSnapshot(state)
        if (ctx.delivery !== "inline") {
          enqueue(state, [massChangeNote(byRoot, toolUseId, folded)])
          return none
        }
        const queued = flush(state, this.sources, ctx, budget, folded.length + 1)
        budget.spend(folded)
        return { block: null, context: [queued, folded].filter(Boolean).join("\n") }
      })
    }

    const shownSet = new Set<string>(this.store.read(scope.agentKey).shown)
    const computedItems = this.editItems(byRoot, shownSet, ctx)
    // Files with an unseen item are told in the message; the others get their first-write reminders beside it.
    const reminder = this.reminders(byRoot, shownSet, new Set(computedItems.flatMap((i) => i.keys)))
    const label = listLabel([...byRoot.values()].flat())

    const updateSession = (state: SessionState): void => {
      for (const [root, rels] of byRoot) noteFiles(state, root, rels)
      delete state.lastStopBlock
    }
    const parentKey =
      scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null
    // A subagent's files go to the session (and parent session) first: if that update fails, nothing is marked and the records come back.
    if (parentKey && parentKey !== scope.agentKey) this.store.update(parentKey, updateSession)
    if (scope.agentKey !== scope.sessionKey) this.store.update(scope.sessionKey, updateSession)
    return this.store.update(scope.agentKey, (state): PostShellResult => {
      dropSnapshot(state)
      if (scope.agentKey === scope.sessionKey) updateSession(state)
      const surviving = unseen(computedItems, new Set(state.shown))
      markShown(state, reminder.silent)
      if (surviving.length > 0) {
        const blocking = blocks && ctx.delivery === "inline"
        const changes = surviving.map((item) => shellChange(item, label, { blocking }))
        const keys = new Set(changes.flatMap((i) => i.keys))
        // Told as a change, not as a read: queued copies of these records give way.
        state.pending = state.pending.filter((p) => !supersededBy(p, keys))
        if (ctx.delivery !== "inline") {
          // The message is marked shown at flush, when agy's next turn renders it; the held write keys now, as the
          // message that names their records is queued ahead of any later write.
          markShown(state, reminder.held)
          enqueue(state, [...changes, ...reminder.items])
          return none
        }
        // Queued items first, keeping room for at least the first record of the message; then the reminders.
        const render = (xs: readonly PendingItem[]): string | null => this.renderAll(xs, ctx, state)
        const first = fitItems(changes.slice(0, 1), this.sources, render, budget.total, budget.total)
        const queued = flush(state, this.sources, ctx, budget, (first.text?.length ?? 0) + 1)
        const block = deliver(state, changes, this.sources, render, budget)
        if (block) markShown(state, reminder.held)
        const reminded = deliver(state, reminder.items, this.sources, render, budget)
        return { block, context: [queued, reminded].filter(Boolean).join("\n") || null }
      }
      enqueue(state, reminder.items)
      return ctx.delivery === "inline" ? { block: null, context: flush(state, this.sources, ctx, budget) } : none
    })
  }

  /**
   * A finished shell call, in one call for every harness: compares the files changed since its pre-shell time first,
   * so a record the command both changed and read is told as a change, then briefs what it showed, each half failing
   * open on its own. A `taskId` (the command went on in the background) defers the comparison to the first Stop after
   * the task ends. Shares one budget across all it returns.
   */
  onShellCall(
    { scope, toolUseId, taskId, command, shellKind, output, failed, blocks, globstar, cwd }: ShellCallParams,
    ctx: HarnessContext,
  ): ShellCallResult {
    const budget = new Budget(ctx.budget)
    let shell: PostShellResult = { block: null, context: null }
    try {
      const deferred = taskId ? this.onBackgroundShell({ scope, toolUseId, taskId }) : false
      if (!deferred) shell = this.onPostShell({ scope, toolUseId, blocks, budget }, ctx)
    } catch {
      // CHOCHIN hooks-fail-open: a failed shell comparison must not cost the read briefing.
    }
    let briefing: string | null = null
    try {
      briefing = this.onPostRead(
        { scope, shellCommand: command, shellKind, shellOutput: output, failed, globstar, cwd, budget },
        ctx,
      )
    } catch (err) {
      // CHOCHIN hooks-fail-open: the shell message above is already marked shown, so it must still go out.
      if (!shell.block && !shell.context) throw err
    }
    return { block: shell.block, notes: shell.context, briefing }
  }

  /**
   * PostToolUse (shell) for a command that went on running in the background: moves its pre-shell time from the
   * agent's state to the session's, keyed by the harness's task id, to be compared at the first Stop after the task
   * ends. Drops background times older than a day. Returns whether one was kept.
   */
  onBackgroundShell({ scope, toolUseId, taskId }: BackgroundShellParams): boolean {
    if (!toolUseId || !scope.agentKey || !scope.sessionKey) return false
    if (!this.store.read(scope.agentKey).shell?.[toolUseId]) return false
    const snapshot = this.store.update(scope.agentKey, (state) => takeSnapshot(state, toolUseId))
    if (!snapshot) return false
    const now = Date.now()
    this.store.update(scope.sessionKey, (state) => {
      const kept = Object.entries(state.background ?? {})
        .filter(([id, snap]) => id !== taskId && now - snap.at < BACKGROUND_TTL_MS)
        .sort(([, a], [, b]) => b.at - a.at)
        .slice(0, MAX_BACKGROUND - 1)
      state.background = { ...Object.fromEntries(kept), [taskId]: snapshot }
    })
    return true
  }

  /**
   * At Stop: compares every kept background time whose task is not in `running` (one listing per root for all of
   * them), drops those and any older than a day, and records the changed files as the session's (so the same Stop's
   * comment check covers them) unless they are a mass change.
   */
  private endedBackground(scope: SessionScope, running: readonly string[], ctx: HarnessContext): Map<string, string[]> {
    const none = new Map<string, string[]>()
    if (!scope.sessionKey) return none
    const kept = this.store.read(scope.sessionKey).background ?? {}
    const live = new Set(running)
    const now = Date.now()
    const expired = Object.keys(kept).filter((id) => now - kept[id].at >= BACKGROUND_TTL_MS)
    const ended = Object.keys(kept).filter((id) => !live.has(id) && now - kept[id].at < BACKGROUND_TTL_MS)
    if (ended.length === 0 && expired.length === 0) return none
    const byRoot = compareRoots(ended.map((id) => kept[id]))
    const own = massChange(byRoot, ctx) === null
    const parentKey =
      scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null
    this.store.update(scope.sessionKey, (state) => {
      const rest = Object.fromEntries(
        Object.entries(state.background ?? {}).filter(([id]) => !ended.includes(id) && !expired.includes(id)),
      )
      if (Object.keys(rest).length > 0) state.background = rest
      else delete state.background
      if (own && byRoot.size > 0) {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels)
        delete state.lastStopBlock
      }
    })
    if (own && byRoot.size > 0 && parentKey) {
      this.store.update(parentKey, (state) => {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels)
        delete state.lastStopBlock
      })
    }
    return byRoot
  }

  /**
   * At Stop: compares the agent's foreground start times still held (a call whose post hook never came: cut off, such
   * as one the user cancelled) as a post-shell hook would, drops them, and records the changed files as the session's
   * unless they are a mass change. Nothing is compared when the harness says work is still running (`idle`
   * false): a held call may not have ended.
   */
  private heldForeground(scope: SessionScope, idle: boolean | undefined, ctx: HarnessContext): Map<string, string[]> {
    const none = new Map<string, string[]>()
    if (idle === false || !scope.agentKey) return none
    const held = this.store.read(scope.agentKey).shell ?? {}
    const ids = Object.keys(held)
    if (ids.length === 0) return none
    const byRoot = compareRoots(ids.map((id) => held[id]))
    this.store.update(scope.agentKey, (state) => {
      for (const id of ids) takeSnapshot(state, id)
    })
    if (byRoot.size > 0 && massChange(byRoot, ctx) === null) {
      const note = (state: SessionState): void => {
        for (const [root, rels] of byRoot) noteFiles(state, root, rels)
        delete state.lastStopBlock
      }
      this.store.update(scope.sessionKey, note)
      const parentKey =
        scope.parentSessionKey && scope.parentSessionKey !== scope.sessionKey ? scope.parentSessionKey : null
      if (parentKey) this.store.update(parentKey, note)
    }
    return byRoot
  }

  /**
   * The Stop message for files a shell command changed with no post hook to tell them (one that ran in the background
   * when `background`, or a cut-off foreground call): unseen records or stale markers, rendered like a post-shell
   * message under what is left of the Stop output's `budget`, then first-write reminders for the changed files with
   * none. What does not fit is queued, unmarked; with nothing unseen, the reminders are queued for the next read.
   * Without a `budget` (a Stop that passes), everything is queued. A mass change is its one line instead.
   */
  private tellStopChanges(
    scope: SessionScope,
    byRoot: ReadonlyMap<string, readonly string[]>,
    budget: Budget | null,
    ctx: HarnessContext,
    background: boolean,
  ): string | null {
    if (byRoot.size === 0) return null
    const folded = massChange(byRoot, ctx)
    if (folded) {
      if (budget && folded.length + 1 <= budget.remaining) {
        budget.spend(folded)
        return folded
      }
      const id = `stop:${background ? "bg" : "fg"}:${Date.now()}`
      this.store.update(scope.agentKey, (state) => enqueue(state, [massChangeNote(byRoot, id, folded)]))
      return null
    }
    const shownSet = new Set<string>(this.store.read(scope.agentKey).shown)
    const computedItems = this.editItems(byRoot, shownSet, ctx)
    const reminder = this.reminders(byRoot, shownSet, new Set(computedItems.flatMap((i) => i.keys)))
    if (computedItems.length === 0 && reminder.items.length === 0 && reminder.silent.length === 0) return null
    const label = listLabel([...byRoot.values()].flat())
    return this.store.update(scope.agentKey, (state) => {
      const surviving = unseen(computedItems, new Set(state.shown))
      markShown(state, reminder.silent)
      if (surviving.length > 0) {
        const changes = surviving.map((item) => shellChange(item, label, { background }))
        const keys = new Set(changes.flatMap((i) => i.keys))
        state.pending = state.pending.filter((p) => !supersededBy(p, keys))
        if (!budget) {
          // Marked shown when the queue renders; the held write keys now, as their message is queued first.
          markShown(state, reminder.held)
          enqueue(state, [...changes, ...reminder.items])
          return null
        }
        const render = (xs: readonly PendingItem[]): string | null => this.renderAll(xs, ctx, state)
        const block = deliver(state, changes, this.sources, render, budget)
        if (block) markShown(state, reminder.held)
        const reminded = deliver(state, reminder.items, this.sources, render, budget)
        return [block, reminded].filter(Boolean).join("\n") || null
      }
      enqueue(state, reminder.items)
      return null
    })
  }

  /**
   * PreInvocation handler (for deferred adapters like `agy`): flushes queued read briefings.
   */
  onPreInvocation({ scope }: PreInvocationParams, ctx: HarnessContext): string | null {
    return this.flushQueued(scope, ctx, new Budget(ctx.budget))
  }

  /**
   * Stop handler: compares the shell commands that ended with no post hook to tell them (background commands the
   * harness no longer lists as running, and held foreground calls unless the harness says work is still running), then,
   * at a handover that is not already a continuation (keyed turns are never treated as one), runs git status and all
   * registered stop checks outside the lock for every dirty repo. Shell changes alone never block: with no check line,
   * their messages are queued for the next tool call and the Stop passes. A Stop the checks block carries, under one
   * budget, the unflagged lines (lint, whole) first, then the flagged lines (long comments) that fit, then the
   * shell-change messages in what is left; what does not fit stays unflagged or queued. A Stop that may not block (a
   * continuation, or no handover) queues the messages too.
   */
  onStop(params: StopParams, ctx: HarnessContext): StopDecision {
    const pass: StopDecision = { block: false, reason: "" }
    const stopParams = params.stopTurnKey ? params : { ...params, stopTurnKey: undefined }
    const { scope } = stopParams
    const foreground = this.heldForeground(scope, stopParams.idle, ctx)
    const background = stopParams.runningTasks
      ? this.endedBackground(scope, stopParams.runningTasks, ctx)
      : new Map<string, string[]>()
    const queueChanges = (): void => {
      try {
        this.tellStopChanges(scope, foreground, null, ctx, false)
        this.tellStopChanges(scope, background, null, ctx, true)
      } catch {
        // CHOCHIN hooks-fail-open: the files are already the session's; only their message is lost.
      }
    }
    // CHOCHIN checked-at-handover-only-checks-block: any Stop hook sets the flag; a turn key blocks once by signature.
    const continuing = stopParams.alreadyContinuing === true && stopParams.stopTurnKey === undefined
    if (continuing || stopParams.handover === false) {
      queueChanges()
      return pass
    }
    let prepared: PreparedStop | null = null
    try {
      prepared = this.prepareStop(stopParams, ctx)
    } catch {
      // CHOCHIN hooks-fail-open: the checks are skipped this Stop; the shell-change messages are still queued.
    }
    const budget = new Budget(ctx.budget)
    budget.spend(prepared && prepared.whole.length > 0 ? prepared.whole.join("\n") : null)
    let lines: string[] = []
    try {
      lines = prepared ? this.claimStop(stopParams, prepared, budget) : []
    } catch {
      // CHOCHIN hooks-fail-open: the check lines wait for the next Stop; the shell-change messages are still queued.
    }
    if (lines.length === 0) {
      // CHOCHIN briefed-in-proportion-across-harnesses: a forced turn only for shell changes would save nothing.
      queueChanges()
      return pass
    }
    let shell: Array<string | null> = []
    try {
      shell = [
        this.tellStopChanges(scope, foreground, budget, ctx, false),
        this.tellStopChanges(scope, background, budget, ctx, true),
      ]
    } catch {
      // CHOCHIN hooks-fail-open: the check lines are already claimed, so the Stop still blocks with them.
    }
    return { block: true, reason: [...lines, ...shell].filter(Boolean).join("\n") }
  }

  /**
   * The stop checks prepared lock-free for every dirty repo, or null when there is nothing to check (no dirty repo, or
   * this turn already blocked on the same repos). `whole` holds the lines of checks with no flag keys (lint).
   */
  private prepareStop({ scope, workspaceDirs, stopTurnKey }: StopParams, ctx: HarnessContext): PreparedStop | null {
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
      return null
    }

    const stopSig =
      stopTurnKey !== undefined && scope.sessionKey
        ? createHash("sha256")
            .update(`${stopTurnKey}\0${[...dirtyRoots].sort().join("\0")}`)
            .digest("hex")
            .slice(0, 24)
        : null
    if (stopSig && snapshot.lastStopBlock === stopSig) return null

    const snapshotFlagged = new Set<string>(snapshot.flagged)
    const checks: PreparedStopCheck[] = []
    for (const root of dirtyRoots) {
      const where = homeSet.has(root) && homeSet.size === 1 ? "" : ` in ${root}`
      for (const check of this.stopChecks) {
        try {
          const files = snapshot.files?.[root] ?? []
          const result = check.prepare({ root, where, flagged: snapshotFlagged, files, ctx })
          if (result) checks.push(result)
        } catch {
          // Isolate per-repo/check failures so other dirty repos and checks still run.
        }
      }
    }
    const whole = checks.filter((c) => c.flagKeys.length === 0).flatMap((c) => c.format(new Set()))
    return { checks, whole, stopSig, hadLastStopBlock: Boolean(snapshot.lastStopBlock) }
  }

  /**
   * The Stop's check lines: `whole` (already charged to `budget`), then each flagged check's lines for as many of its
   * unflagged keys as fit what is left of `budget`. Claims only the keys rendered, once per session (and once per turn
   * where keyed). Returns no lines if this turn already blocked on the same repos.
   */
  private claimStop({ scope, stopTurnKey }: StopParams, prepared: PreparedStop, budget: Budget): string[] {
    const { checks, whole, stopSig, hadLastStopBlock } = prepared
    const flaggedChecks = checks.filter((c) => c.flagKeys.length > 0)
    // Adds the keys rendered to `flagged`.
    const render = (flagged: Set<string>): string[] => {
      const lines = [...whole]
      for (const check of flaggedChecks) {
        const fitted = fitFlagged(check, flagged, budget)
        lines.push(...fitted.lines)
        fitted.keys.forEach((k) => flagged.add(k))
      }
      return lines
    }
    const needsStoreUpdate =
      Boolean(scope.sessionKey) &&
      (flaggedChecks.length > 0 || (checks.length > 0 && Boolean(stopSig)) || (stopTurnKey !== undefined && hadLastStopBlock))
    if (!needsStoreUpdate) return render(new Set())

    let lines: string[] = []
    this.store.update(scope.sessionKey, (state) => {
      if (stopSig && state.lastStopBlock === stopSig) return
      const live = new Set<string>(state.flagged)
      lines = render(live)
      if (live.size !== state.flagged.length) state.flagged = [...live]
      if (lines.length > 0 && stopSig) {
        state.lastStopBlock = stopSig
      } else if (lines.length === 0 && stopTurnKey !== undefined && state.lastStopBlock) {
        delete state.lastStopBlock
      }
    })
    return lines
  }
}

interface PreparedStop {
  readonly checks: readonly PreparedStopCheck[]
  /** Lines of the checks with no flag keys, rendered whole. */
  readonly whole: readonly string[]
  readonly stopSig: string | null
  readonly hadLastStopBlock: boolean
}

/**
 * A flagged check's lines for the longest run of its keys not in `flagged` whose rendering fits what is left of
 * `budget` (charged for it). With nothing yet charged to `budget`, the first key is taken even if it passes, so the
 * check never stalls. The keys rendered are returned for claiming; the rest stay unflagged.
 */
function fitFlagged(
  check: PreparedStopCheck,
  flagged: ReadonlySet<string>,
  budget: Budget,
): { lines: string[]; keys: string[] } {
  const fresh = check.flagKeys.filter((k) => !flagged.has(k))
  const text = (n: number): string => check.format(new Set(fresh.slice(0, n))).join("\n")
  const fits = (n: number): boolean => text(n).length <= budget.remaining - 1
  // The rendering grows with each key taken, so the longest run that fits is found by bisection.
  let lo = 0
  let hi = fresh.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (fits(mid)) lo = mid
    else hi = mid - 1
  }
  if (lo === 0 && fresh.length > 0 && budget.remaining >= budget.total) lo = 1
  if (lo === 0) return { lines: [], keys: [] }
  const keys = fresh.slice(0, lo)
  const lines = check.format(new Set(keys))
  budget.spend(lines.join("\n"))
  return { lines, keys }
}

/**
 * The post-shell message: each edit source's edit-mode briefing under one shell header. A source's own first line is
 * its edit-pause header ("Edit paused once …"), which does not fit a command that already ran, so it is dropped.
 */
function renderShellChange(
  items: readonly PendingItem[],
  sources: readonly BriefingSource[],
  ctx: HarnessContext,
  label: string,
  {
    background = false,
    blocking = false,
    shown = new Set<string>(),
  }: { background?: boolean; blocking?: boolean; shown?: ReadonlySet<string> } = {},
): string | null {
  const body: string[] = []
  for (const source of sources) {
    const mine = items.filter((i) => i.sourceId === source.id)
    if (mine.length === 0) continue
    const rendered = source.render(mine, ctx, { mode: "edit", rel: label, shown })
    if (rendered) body.push(...rendered.split("\n").slice(1))
  }
  if (body.length === 0) return null
  const fullRecord = `open \`<slug>.md\` or run \`${ctx.cliCmd} show <slug>\` only if you need the full record`
  const command = `your ${background ? "background " : ""}shell command`
  return [
    // A block says why it stops the agent: these records are new to it.
    blocking
      ? `Records you haven't seen yet apply to ${label}, which changed while ${command} ran (${fullRecord}):`
      : `${label} changed while ${command} ran; these records apply (${fullRecord}):`,
    ...body,
    // Chochin cannot tell which session wrote a file: another session or tool in the worktree may have.
    "If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.",
  ].join("\n")
}

export function createDefaultHookEngine(store: ISessionStore = new FileSessionStore()): HookEngine {
  return new HookEngine(
    store,
    [new AdrBriefingSource(), new ScopedRuleBriefingSource()],
    [new LintStopCheck(), new LongCommentStopCheck()],
  )
}
