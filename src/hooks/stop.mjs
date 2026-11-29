// @ts-check
/**
 * @file Claude Code Stop hook: before the agent hands work back, lint the ADRs and flag the long comments in or
 * near its changes, in the cwd's repo and every repo the session edited. Either blocks the stop once; lint
 * warnings never block.
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { blockKey, changedComments, formatBlock } from "../comments.mjs"
import { lint } from "../lint.mjs"
import { CONFIG_FILE, findRoot, readConfig } from "../config.mjs"
import { git } from "../repo.mjs"
import { openSession, seen } from "./session.mjs"

/**
 * @param {import("./session.mjs").HookInput & { stop_hook_active?: boolean }} input
 * @param {{ stateDir?: string }} [options]
 * @returns {{ block: boolean, reason: string }}
 */
export function stop(input, options = {}) {
  const pass = { block: false, reason: "" }
  // Already blocked once this turn: let it end rather than loop on an error the agent can't fix.
  if (input.stop_hook_active || !input.cwd) return pass
  const home = findRoot(input.cwd)
  const edited = openSession({ session_id: input.session_id }, options.stateDir).state.roots
  const roots = [...new Set([home, ...edited])].filter((root) => root !== null && existsSync(join(root, CONFIG_FILE)))
  const session = openSession(input, options.stateDir)
  const lines = roots.flatMap((root) => check(root, root === home ? "" : ` in ${root}`, session.state))
  if (lines.length === 0) return pass
  session.save()
  return { block: true, reason: lines.join("\n") }
}

/**
 * What blocks the stop in one repo with uncommitted changes: lint errors, then long comments not flagged
 * before, which it marks flagged.
 * @param {string} root @param {string} where @param {import("./session.mjs").State} state
 */
function check(root, where, state) {
  if (git(["status", "--porcelain"], root).trim() === "") return []
  const lines = []

  const { errors } = lint(root)
  if (errors.length > 0) {
    lines.push(
      `chochin lint found ${errors.length} error(s)${where}. Fix them before finishing; broken scope or exemplars are fixed with chochin set, never by hand (chochin:maintaining-decisions skill):`,
      ...errors.map((f) => `  ${f.where}: ${f.message}`),
    )
  }

  const config = readConfig(root)
  const comments = config.errors.length > 0 ? null : config.config.comments
  if (!comments) return lines
  const flagged = new Set(state.flagged)
  const fresh = newComments(root, comments.near).filter((b) => !flagged.has(seen(root, blockKey(b))))
  if (fresh.length > 0) {
    const rule = comments.rule ? `the comment rule in ${comments.rule}` : "the repo's comment rule"
    lines.push(
      `${fresh.length} comment(s) longer than ${comments.maxLines} lines in or near your changes${where}. Classify each one by ${rule} before finishing (chochin:maintaining-decisions flow 7, Long comment):`,
      ...fresh.map((b) => `  ${formatBlock(b)}`),
    )
    state.flagged = [...flagged, ...fresh.map((b) => seen(root, blockKey(b)))]
  }
  return lines
}

/** Long comments in or near the changes since HEAD; none when there's no HEAD yet. @param {string} root @param {number} near */
function newComments(root, near) {
  try {
    return changedComments(root, "HEAD", near)
  } catch {
    return []
  }
}

/** `chochin hook stop`: reads the hook input from stdin, writes the block decision to stdout. */
export function main() {
  try {
    const { block, reason } = stop(JSON.parse(readFileSync(0, "utf8")))
    if (block) process.stdout.write(JSON.stringify({ decision: "block", reason }))
  } catch {
    // CHOCHIN hooks-fail-open: a broken tool must never trap the agent in a turn
  }
}
