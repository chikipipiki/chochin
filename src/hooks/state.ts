// Single generalized per-agent & per-session locked atomic state store for hooks.
import { createHash } from "node:crypto"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
  type Stats,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

export interface PendingItem {
  readonly sourceId: string
  readonly keys: readonly string[]
  readonly data: Record<string, unknown>
}

export interface SessionState {
  shown: string[]
  flagged: string[]
  roots: string[]
  pending: PendingItem[]
  lastStopBlock?: string
}

export interface ISessionStore {
  read(scopeKey: string | null | undefined): SessionState
  update<T>(scopeKey: string | null | undefined, fn: (state: SessionState) => T): T
  clearAgent(agentKey: string | null | undefined): void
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

function getErrnoCode(err: unknown): string | undefined {
  if (err !== null && typeof err === "object" && "code" in err) {
    const code = (err as { code?: unknown }).code
    return typeof code === "string" ? code : undefined
  }
  return undefined
}

function emptyState(): SessionState {
  return { shown: [], flagged: [], roots: [], pending: [] }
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
  return {
    sourceId: obj.sourceId,
    keys: [...obj.keys],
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
  return {
    shown: Array.isArray(obj.shown) ? obj.shown.filter((x): x is string => typeof x === "string") : [],
    flagged: Array.isArray(obj.flagged) ? obj.flagged.filter((x): x is string => typeof x === "string") : [],
    roots: Array.isArray(obj.roots) ? obj.roots.filter((x): x is string => typeof x === "string") : [],
    pending,
    ...(typeof obj.lastStopBlock === "string" ? { lastStopBlock: obj.lastStopBlock } : {}),
  }
}

/** Private per-user directory under os.tmpdir(), or explicit override via CHOCHIN_STATE_DIR. */
function defaultStateDir(): string {
  const envDir = process.env.CHOCHIN_STATE_DIR
  if (typeof envDir === "string" && envDir.length > 0) {
    return resolve(envDir)
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : null
  return join(tmpdir(), `chochin-${uid ?? "user"}`)
}

/**
 * Ensures `dir` exists and validates it is a directory (plus symlink, ownership, and non-group/world-writable
 * permission checks on POSIX).
 */
function resolveStateDir(stateDir: string | undefined, create: boolean): string | null {
  const dir = stateDir !== undefined ? stateDir : defaultStateDir()
  const getuid = typeof process.getuid === "function" ? process.getuid.bind(process) : null
  let st: Stats
  try {
    st = getuid ? lstatSync(dir) : statSync(dir)
  } catch (err: unknown) {
    if (getErrnoCode(err) !== "ENOENT") throw err
    if (!create) return null
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    st = getuid ? lstatSync(dir) : statSync(dir)
  }
  if (getuid) {
    if (st.isSymbolicLink()) {
      throw new Error(`chochin: refusing to use unsafe state directory ${dir}`)
    }
    if (!st.isDirectory()) {
      throw new Error(`chochin: state directory path is not a directory: ${dir}`)
    }
    if (st.uid !== getuid() || (st.mode & 0o022) !== 0) {
      throw new Error(`chochin: refusing to use unsafe state directory ${dir}`)
    }
  } else if (!st.isDirectory()) {
    throw new Error(`chochin: state directory path is not a directory: ${dir}`)
  }
  return dir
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

  clearAgent(agentKey: string | null | undefined): void {
    if (!agentKey) return
    this.update(agentKey, (state) => {
      state.shown = []
      state.pending = []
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
