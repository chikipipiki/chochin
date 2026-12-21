// Single generalized per-agent & per-session locked atomic state store for hooks.
import { createHash } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { getErrnoCode, resolveStateDir } from "../core/state-dir.ts"

export interface PendingItem {
  readonly sourceId: string
  /** Shown-set keys: an item with one already shown (or queued) is not told again. */
  readonly keys: readonly string[]
  /**
   * More shown-set keys marked once the item renders, without deduplicating it: the once-per-agent guidance told
   * with the first record that needs it.
   */
  readonly marks?: readonly string[]
  readonly data: Record<string, unknown>
}

/** What a pre-shell hook keeps for its post-shell comparison: when the command started and the repo roots in play. */
export interface ShellSnapshot {
  at: number
  roots: string[]
}

export interface SessionState {
  shown: string[]
  flagged: string[]
  roots: string[]
  /** Repo-relative files this session wrote (edit tools and shell changes), keyed by repo root. */
  files?: Record<string, string[]>
  /** Pre-shell start times (and roots) awaiting their post-shell comparison, keyed by tool call id. */
  shell?: Record<string, ShellSnapshot>
  /**
   * Session state only: start times (and roots) of shell commands still running in the background, keyed by the
   * harness's task id, compared at the first `Stop` that no longer lists the task as running.
   */
  background?: Record<string, ShellSnapshot>
  pending: PendingItem[]
  lastStopBlock?: string
}

export interface ISessionStore {
  read(scopeKey: string | null | undefined): SessionState
  update<T>(scopeKey: string | null | undefined, fn: (state: SessionState) => T): T
  /** Clears an agent's shown set (but the keys `keep` names), as after a compaction; its queue stays. */
  clearAgent(agentKey: string | null | undefined, keep?: (key: string) => boolean): void
}

const LOCK_RETRY_MS = 5
const LOCK_TIMEOUT_MS = 250
const STALE_LOCK_MS = 5000
const RENAME_RETRIES = 5
const RENAME_RETRY_MS = 5
const SLEEP_BUF = new Int32Array(new SharedArrayBuffer(4))

function sleepMs(ms: number): void {
  Atomics.wait(SLEEP_BUF, 0, 0, ms)
}


function emptyState(): SessionState {
  return { shown: [], flagged: [], roots: [], pending: [] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function normalizeFiles(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  if (!isRecord(raw)) return out
  for (const [root, rels] of Object.entries(raw)) {
    if (!Array.isArray(rels)) continue
    const kept = rels.filter((x): x is string => typeof x === "string" && x.length > 0)
    if (kept.length > 0) out[root] = kept
  }
  return out
}

function normalizeShell(raw: unknown): Record<string, ShellSnapshot> {
  const out: Record<string, ShellSnapshot> = {}
  if (!isRecord(raw)) return out
  for (const [id, entry] of Object.entries(raw)) {
    if (!isRecord(entry) || typeof entry.at !== "number" || !Number.isFinite(entry.at)) continue
    if (!Array.isArray(entry.roots)) continue
    const roots = [...new Set(entry.roots.filter((r): r is string => typeof r === "string" && r.length > 0))]
    if (roots.length > 0) out[id] = { at: entry.at, roots }
  }
  return out
}

function normalizePendingItem(raw: unknown): PendingItem | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.sourceId !== "string" || obj.sourceId.length === 0) return null
  if (
    !Array.isArray(obj.keys) ||
    obj.keys.length === 0 ||
    !obj.keys.every((k): k is string => typeof k === "string" && k.length > 0)
  ) {
    return null
  }
  if (obj.data === null || typeof obj.data !== "object" || Array.isArray(obj.data)) return null
  const marks = Array.isArray(obj.marks) ? obj.marks.filter((k): k is string => typeof k === "string" && k.length > 0) : []
  return {
    sourceId: obj.sourceId,
    keys: [...obj.keys],
    ...(marks.length > 0 ? { marks } : {}),
    data: obj.data as Record<string, unknown>,
  }
}

function normalizeState(raw: unknown): SessionState {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return emptyState()
  const obj = raw as Record<string, unknown>
  const pending: PendingItem[] = []
  if (Array.isArray(obj.pending)) {
    for (const entry of obj.pending) {
      const normalized = normalizePendingItem(entry)
      if (normalized) pending.push(normalized)
    }
  }
  const files = normalizeFiles(obj.files)
  const shell = normalizeShell(obj.shell)
  const background = normalizeShell(obj.background)
  return {
    ...(Object.keys(files).length > 0 ? { files } : {}),
    ...(Object.keys(shell).length > 0 ? { shell } : {}),
    ...(Object.keys(background).length > 0 ? { background } : {}),
    shown: Array.isArray(obj.shown) ? obj.shown.filter((x): x is string => typeof x === "string") : [],
    flagged: Array.isArray(obj.flagged) ? obj.flagged.filter((x): x is string => typeof x === "string") : [],
    roots: Array.isArray(obj.roots) ? obj.roots.filter((x): x is string => typeof x === "string") : [],
    pending,
    ...(typeof obj.lastStopBlock === "string" ? { lastStopBlock: obj.lastStopBlock } : {}),
  }
}

function sessionFile(dir: string, scopeKey: string): string {
  const hash = createHash("sha256").update(scopeKey).digest("hex").slice(0, 24)
  return join(dir, `chochin-session-${hash}.json`)
}

function acquireLock(lockDir: string): void {
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  for (;;) {
    try {
      mkdirSync(lockDir, { mode: 0o700 })
      return
    } catch (err: unknown) {
      if (getErrnoCode(err) !== "EEXIST") throw err
    }
    try {
      const st = statSync(lockDir)
      if (Date.now() - st.mtimeMs > STALE_LOCK_MS) {
        const stale = `${lockDir}.stale.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
        renameSync(lockDir, stale)
        rmSync(stale, { recursive: true, force: true })
        continue
      }
    } catch {
      // Lock was released or moved concurrently; retry acquisition.
    }
    if (Date.now() >= deadline) {
      throw new Error(`chochin: timed out waiting for session lock ${lockDir}`)
    }
    sleepMs(LOCK_RETRY_MS)
  }
}

function releaseLock(lockDir: string): void {
  try {
    rmSync(lockDir, { recursive: true, force: true })
  } catch {
    // Best-effort unlock cleanup.
  }
}

function readStateFile(path: string): SessionState {
  if (!existsSync(path)) return emptyState()
  try {
    return normalizeState(JSON.parse(readFileSync(path, "utf8")) as unknown)
  } catch {
    return emptyState()
  }
}

function writeStateAtomic(path: string, serialized: string): void {
  const tmp = `${path}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
  try {
    writeFileSync(tmp, serialized, { mode: 0o600 })
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tmp, path)
        return
      } catch (err: unknown) {
        const code = getErrnoCode(err)
        if ((code === "EPERM" || code === "EACCES") && attempt < RENAME_RETRIES) {
          sleepMs(RENAME_RETRY_MS)
          continue
        }
        throw err
      }
    }
  } catch (err: unknown) {
    try {
      rmSync(tmp, { force: true })
    } catch {
      // Best-effort temp file cleanup.
    }
    throw err
  }
}

/**
 * File-backed session store with lockdir mutual exclusion, stale-lock recovery, and atomic writes.
 */
export class FileSessionStore implements ISessionStore {
  readonly stateDir?: string

  constructor(stateDir?: string) {
    this.stateDir = stateDir
  }

  /** Resolves the session JSON file path for `scopeKey`, or `null` if the state directory does not exist yet. */
  sessionFilePath(scopeKey: string): string | null {
    const dir = resolveStateDir(this.stateDir, false)
    return dir ? sessionFile(dir, scopeKey) : null
  }

  read(scopeKey: string | null | undefined): SessionState {
    if (!scopeKey) return emptyState()
    const dir = resolveStateDir(this.stateDir, false)
    if (!dir) return emptyState()
    return readStateFile(sessionFile(dir, scopeKey))
  }

  update<T>(scopeKey: string | null | undefined, fn: (state: SessionState) => T): T {
    if (!scopeKey) return fn(emptyState())
    const dir = resolveStateDir(this.stateDir, true)
    if (!dir) return fn(emptyState())
    const path = sessionFile(dir, scopeKey)
    const lockDir = `${path}.lock`
    acquireLock(lockDir)
    try {
      const state = readStateFile(path)
      const before = JSON.stringify(state)
      const result = fn(state)
      const after = JSON.stringify(state)
      if (after !== before) writeStateAtomic(path, after)
      return result
    } finally {
      releaseLock(lockDir)
    }
  }

  clearAgent(agentKey: string | null | undefined, keep?: (key: string) => boolean): void {
    if (!agentKey) return
    // Held shell start times stay: a compaction says nothing about the files a cut-off command changed. The queue stays
    // too: its items were never shown, so the compaction took none of them from the agent.
    this.update(agentKey, (state) => {
      state.shown = keep ? state.shown.filter(keep) : []
    })
  }
}

/** Repo-scoped deduplication key. */
export function seen(root: string, key: string): string {
  return `${root}\0${key}`
}

/** Marks records the agent already read/showed so no hook briefs them again. */
export function noteKnown(state: SessionState, root: string, slugs: readonly string[]): void {
  if (slugs.length === 0) return
  state.shown = [...new Set([...state.shown, ...slugs.map((slug) => seen(root, slug))])]
}

/** Records `rels` as files this session wrote in `root` (for the Stop comment check). */
export function noteFiles(state: SessionState, root: string, rels: readonly string[]): void {
  if (rels.length === 0) return
  if (!state.roots.includes(root)) state.roots.push(root)
  const current = state.files?.[root] ?? []
  const added = rels.filter((r) => !current.includes(r))
  if (added.length > 0) state.files = { ...state.files, [root]: [...current, ...added] }
}

/** Whether `rels` are all already recorded as written in `root`. */
export function filesNoted(state: SessionState, root: string, rels: readonly string[]): boolean {
  const current = state.files?.[root] ?? []
  return state.roots.includes(root) && rels.every((r) => current.includes(r))
}
