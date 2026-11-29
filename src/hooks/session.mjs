// @ts-check
// Single generalized per-agent & per-session locked atomic state store for hooks.
import { createHash } from "node:crypto"
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * @typedef {{
 *   key: string,
 *   kind: "adr" | "stale" | "rule",
 *   root: string,
 *   line?: string,
 *   status?: string,
 *   rel?: string,
 *   body?: string,
 *   file?: string,
 *   realpathKey?: string,
 * }} PendingItem
 *
 * `shown` holds records, stale markers, and path-scoped rules already delivered to this agent, keyed by repo (`seen`).
 * `flagged` holds long comments already flagged by Stop, keyed by repo and content hash.
 * `roots` holds repos edited during the session so Stop checks them.
 * `pending` holds structured briefings queued for deferred delivery (e.g. `agy` PreInvocation).
 * `lastStopBlock` holds a hash of the last Stop block reason + turn input to prevent Stop loops if a harness omits continuation flags.
 * @typedef {{ shown: string[], flagged: string[], roots: string[], pending: PendingItem[], lastStopBlock?: string }} State
 */

const LOCK_RETRY_MS = 5
const LOCK_TIMEOUT_MS = 250
const STALE_LOCK_MS = 5000
const RENAME_RETRIES = 5
const RENAME_RETRY_MS = 5
const SLEEP_BUF = new Int32Array(new SharedArrayBuffer(4))

/** @param {number} ms */
function sleepMs(ms) {
  Atomics.wait(SLEEP_BUF, 0, 0, ms)
}

/** @returns {State} */
function emptyState() {
  return { shown: [], flagged: [], roots: [], pending: [] }
}

/** @param {unknown} raw @returns {State} */
function normalizeState(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyState()
  const obj = /** @type {Record<string, unknown>} */ (raw)
  return {
    shown: Array.isArray(obj.shown) ? obj.shown.filter((x) => typeof x === "string") : [],
    flagged: Array.isArray(obj.flagged) ? obj.flagged.filter((x) => typeof x === "string") : [],
    roots: Array.isArray(obj.roots) ? obj.roots.filter((x) => typeof x === "string") : [],
    pending: Array.isArray(obj.pending)
      ? obj.pending.filter((x) => x !== null && typeof x === "object" && typeof /** @type {any} */ (x).key === "string")
      : [],
    ...(typeof obj.lastStopBlock === "string" ? { lastStopBlock: obj.lastStopBlock } : {}),
  }
}

/** Private per-user directory under os.tmpdir(). */
function defaultStateDir() {
  const uid = typeof process.getuid === "function" ? process.getuid() : null
  return join(tmpdir(), `chochin-${uid ?? "user"}`)
}

/**
 * Ensures `dir` exists and, when using the default per-user tmp dir on POSIX, verifies it is a real
 * directory owned by the current user (preventing symlink or pre-creation hijacking in shared /tmp).
 * @param {string | undefined} stateDir @param {boolean} create
 * @returns {string | null}
 */
function resolveStateDir(stateDir, create) {
  const isDefault = stateDir === undefined
  const dir = isDefault ? defaultStateDir() : stateDir
  if (!existsSync(dir)) {
    if (!create) return null
    mkdirSync(dir, { recursive: true, mode: 0o700 })
  }
  if (isDefault && typeof process.getuid === "function") {
    const st = lstatSync(dir)
    if (!st.isDirectory() || st.uid !== process.getuid()) {
      throw new Error(`chochin: refusing to use unsafe state directory ${dir}`)
    }
  }
  return dir
}

/** @param {string} dir @param {string} scopeKey */
function sessionFile(dir, scopeKey) {
  const hash = createHash("sha256").update(scopeKey).digest("hex").slice(0, 24)
  return join(dir, `chochin-session-${hash}.json`)
}

/**
 * Acquires an exclusive directory lock with stale-lock recovery (atomic rename before remove).
 * Throws if the lock cannot be acquired within the retry budget so hooks fail open without unlocked writes.
 * @param {string} lockDir
 */
function acquireLock(lockDir) {
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  for (;;) {
    try {
      mkdirSync(lockDir)
      return
    } catch (e) {
      const code = /** @type {NodeJS.ErrnoException} */ (e).code
      if (code !== "EEXIST") throw e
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
      // Lock was released or moved by another process; retry acquisition.
    }
    if (Date.now() >= deadline) {
      throw new Error(`chochin: timed out waiting for session lock ${lockDir}`)
    }
    sleepMs(LOCK_RETRY_MS)
  }
}

/** @param {string} lockDir */
function releaseLock(lockDir) {
  try {
    rmSync(lockDir, { recursive: true, force: true })
  } catch {
    // Ignore cleanup errors on unlock.
  }
}

/** @param {string} path @returns {State} */
function readStateFile(path) {
  if (!existsSync(path)) return emptyState()
  try {
    return normalizeState(JSON.parse(readFileSync(path, "utf8")))
  } catch {
    return emptyState()
  }
}

/**
 * Writes state atomically via temp file + rename, retrying briefly on Windows EPERM/EACCES.
 * @param {string} path @param {State} state
 */
function writeStateAtomic(path, state) {
  const tmp = `${path}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
  try {
    writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 })
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tmp, path)
        return
      } catch (e) {
        const code = /** @type {NodeJS.ErrnoException} */ (e).code
        if ((code === "EPERM" || code === "EACCES") && attempt < RENAME_RETRIES) {
          sleepMs(RENAME_RETRY_MS)
          continue
        }
        throw e
      }
    }
  } catch (e) {
    try {
      rmSync(tmp, { force: true })
    } catch {}
    throw e
  }
}

/**
 * Runs `fn` with exclusive locked access to the state for `scopeKey`, persisting any mutations atomically.
 * When `scopeKey` is null or empty, runs `fn` on a fresh ephemeral in-memory state with no lock or disk I/O.
 * @template T
 * @param {string | null | undefined} scopeKey
 * @param {(state: State) => T} fn
 * @param {string} [stateDir]
 * @returns {T}
 */
export function withSession(scopeKey, fn, stateDir) {
  if (!scopeKey) return fn(emptyState())
  const dir = resolveStateDir(stateDir, true)
  if (!dir) return fn(emptyState())
  const path = sessionFile(dir, scopeKey)
  const lockDir = `${path}.lock`
  acquireLock(lockDir)
  try {
    const state = readStateFile(path)
    const result = fn(state)
    writeStateAtomic(path, state)
    return result
  } finally {
    releaseLock(lockDir)
  }
}

/**
 * Reads a lock-free snapshot of the state for `scopeKey` (for doing slow FS/git work outside `withSession`).
 * @param {string | null | undefined} scopeKey
 * @param {string} [stateDir]
 * @returns {State}
 */
export function readSession(scopeKey, stateDir) {
  if (!scopeKey) return emptyState()
  const dir = resolveStateDir(stateDir, false)
  if (!dir) return emptyState()
  return readStateFile(sessionFile(dir, scopeKey))
}

/** The state key for something in a repo: two repos can hold records, or rules, of the same name. @param {string} root @param {string} key */
export function seen(root, key) {
  return `${root}\0${key}`
}

/** Marks records the agent already knows, so no hook tells it about them. @param {State} state @param {string} root @param {string[]} slugs */
export function noteKnown(state, root, slugs) {
  if (slugs.length === 0) return
  state.shown = [...new Set([...state.shown, ...slugs.map((slug) => seen(root, slug))])]
}

/**
 * Clears an agent's shown & pending state (e.g. after compaction), keeping session-level `roots` and `flagged`.
 * @param {string | null | undefined} agentKey
 * @param {string} [stateDir]
 */
export function clearAgentState(agentKey, stateDir) {
  if (!agentKey) return
  withSession(
    agentKey,
    (state) => {
      state.shown = []
      state.pending = []
    },
    stateDir,
  )
}
