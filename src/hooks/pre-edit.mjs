// @ts-check
/**
 * @file Claude Code PreToolUse hook: the first edit to a file under an ADR the agent hasn't seen this session
 * is denied, with the records as the reason, so the agent reads them before the code changes. The
 * re-sent edit passes. Any failure lets the edit through.
 */
import { readFileSync } from "node:fs"
import { locate } from "../config.mjs"
import { briefing, noteRoot, openSession } from "./session.mjs"

/**
 * The reason to deny editing `tool_input.file_path`, or "" when nothing new applies.
 * @param {import("./session.mjs").HookInput & { tool_input?: { file_path?: string } }} input @param {{ stateDir?: string }} [opts]
 */
export function preEdit(input, opts = {}) {
  const file = input.tool_input?.file_path
  const cwd = input.cwd
  if (!file || !cwd) return ""
  const found = locate(cwd, file)
  if (!found) return ""
  const { root, rel } = found
  noteRoot(input, root, opts.stateDir)

  const session = openSession(input, opts.stateDir)
  const lines = briefing(root, [rel], session.state)
  if (lines.length === 0) return ""
  session.save()
  return [
    `Edit paused once: read the records that apply to ${rel} (chochin show <slug> prints one in full), then send the edit again, changed if it needs to be. These won't pause an edit again this session (chochin for <path> lists them).`,
    ...lines,
  ].join("\n")
}

/** `chochin hook pre-edit`: reads the hook input from stdin, writes the decision to stdout. */
export function main() {
  try {
    const reason = preEdit(JSON.parse(readFileSync(0, "utf8")))
    if (reason) {
      const output = { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason }
      process.stdout.write(JSON.stringify({ hookSpecificOutput: output }))
    }
  } catch {
    // CHOCHIN hooks-fail-open: a broken tool must never block editing
  }
}
