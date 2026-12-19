// Which files a shell command changed: the files git lists whose change time is at or after the time it started.
import { existsSync, lstatSync, statSync } from "node:fs"
import { join } from "node:path"
import { findRoot } from "../core/config.ts"
import { git } from "../core/git.ts"
import { existingDir, resolveFrom, resolveRealPath } from "../core/paths.ts"

const MAX_COMMAND_PATHS = 20
/**
 * How far before the stored time a change still counts: Linux stamps files from a coarse clock that can lag the
 * precise one `Date.now()` reads by a scheduler tick (up to 10 ms).
 */
const CLOCK_SLACK_MS = 20

/**
 * Repo-relative files `git ls-files --cached --others --exclude-standard` lists in `root` (tracked, plus untracked
 * files that are not ignored), each with its last change time: the later of mtime and ctime, so a rename or a write
 * that keeps the old mtime (`mv`, `cp -p`, `tar x`, `touch -d`) counts too. Files that are gone and directories
 * (submodules) are left out. Read-only: takes no index lock and does not refresh the index.
 */
export function fileTimes(root: string): Map<string, number> {
  const times = new Map<string, number>()
  for (const rel of git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], root).split("\0")) {
    if (!rel || times.has(rel)) continue
    try {
      const st = lstatSync(join(root, rel))
      if (!st.isDirectory()) times.set(rel, Math.max(st.mtimeMs, st.ctimeMs))
    } catch {
      // Listed but gone (deleted): not detected.
    }
  }
  return times
}

/**
 * Whether a file last changed at `changed` (ms) changed at or after `since` (ms). A whole-second (or two-second)
 * stamp may come from a filesystem that rounds down to that unit (HFS+, ext3, many network shares; FAT), so it is
 * compared with `since` rounded down to the same unit; a finer stamp is compared exactly.
 */
function changedAtOrAfter(changed: number, since: number): boolean {
  const from = since - CLOCK_SLACK_MS
  if (changed >= from) return true
  const unit = changed % 2000 === 0 ? 2000 : changed % 1000 === 0 ? 1000 : 0
  return unit > 0 && changed >= Math.floor(from / unit) * unit
}

/** Repo-relative files in `root` that changed at or after `since` (ms), sorted; `times` when already listed. */
export function changedSince(
  root: string,
  since: number,
  times: ReadonlyMap<string, number> = fileTimes(root),
): string[] {
  return [...times].filter(([, changed]) => changedAtOrAfter(changed, since)).map(([rel]) => rel).sort()
}

/**
 * Opted-in repo roots of path-like words (containing a slash) in a shell command, resolved against `cwd`.
 * Deliberately loose: a word that is not a path only costs a lookup.
 */
export function commandRoots(command: string, cwd: string | null | undefined): string[] {
  const roots = new Set<string>()
  const dirs = new Set<string>()
  for (const raw of command.split(/[\s;|&()<>]+/)) {
    let word = raw.replace(/^['"]+|['"]+$/g, "")
    if (word.startsWith("-")) {
      const eq = word.indexOf("=")
      if (eq < 0) continue
      word = word.slice(eq + 1)
    }
    if (!/[/\\]/.test(word) || word.includes("://")) continue
    const abs = resolveFrom(cwd, word)
    const real = abs ? resolveRealPath(abs) : null
    if (!real) continue
    let dir: string | null
    try {
      dir = existsSync(real) && statSync(real).isDirectory() ? real : existingDir(real)
    } catch {
      dir = existingDir(real)
    }
    if (!dir || dirs.has(dir)) continue
    dirs.add(dir)
    const root = findRoot(dir)
    if (root) roots.add(root)
    if (dirs.size >= MAX_COMMAND_PATHS) break
  }
  return [...roots]
}
