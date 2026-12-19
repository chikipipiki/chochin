// The hook state directory: where it is, and whether it is safe to use. Below `hooks/` so `records/` may read it.
import { lstatSync, mkdirSync, statSync, type Stats } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

/** The errno code of a thrown fs error, if it has one. */
export function getErrnoCode(err: unknown): string | undefined {
  if (err !== null && typeof err === "object" && "code" in err) {
    const code = (err as { code?: unknown }).code
    return typeof code === "string" ? code : undefined
  }
  return undefined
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
export function resolveStateDir(stateDir: string | undefined, create: boolean): string | null {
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

/**
 * The hook state directory (`CHOCHIN_STATE_DIR`, else a private per-user dir under the OS temp dir) if it already
 * exists and passes the same safety checks as the session store; otherwise null. Never creates it, never throws.
 */
export function existingStateDir(): string | null {
  try {
    return resolveStateDir(undefined, false)
  } catch {
    return null
  }
}
