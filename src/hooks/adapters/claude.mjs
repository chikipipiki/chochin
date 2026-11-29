// @ts-check
// Thin Claude Code hook adapter: translates snake_case stdin/stdout into calls to `engine.mjs`.
import { appendFileSync, existsSync, readFileSync } from "node:fs"
import { onPostRead, onPreEdit, onPreInvocation, onSessionStart, onStop } from "../engine.mjs"
import { CLAUDE_RULES_DIR } from "../rules.mjs"

/**
 * @typedef {{
 *   session_id?: string,
 *   agent_id?: string,
 *   cwd?: string,
 *   source?: string,
 *   tool_name?: string,
 *   tool_input?: { file_path?: string, notebook_path?: string, command?: string },
 *   stop_hook_active?: boolean,
 * }} ClaudeHookInput
 */

/** @param {{ stateDir?: string }} [opts] @returns {import("../engine.mjs").HarnessContext} */
export function claudeContext(opts = {}) {
  return {
    harness: "claude",
    cliCmd: "chochin",
    skillName: "chochin:maintaining-decisions",
    delivery: "inline",
    nativeRuleDirs: [CLAUDE_RULES_DIR],
    stateDir: opts.stateDir,
  }
}

/** @param {ClaudeHookInput} input @returns {import("../engine.mjs").SessionScope} */
export function claudeScope(input) {
  const sessionKey = input.session_id ?? null
  const agentKey = input.session_id ? [input.session_id, input.agent_id].filter(Boolean).join("-") : null
  return { agentKey, sessionKey }
}

/**
 * Defines `chochin` in Claude Code's session shell by appending a shell function pointing directly at the
 * plugin's Node bundle (`<CLAUDE_PLUGIN_ROOT>/lib/chochin.mjs`) to `CLAUDE_ENV_FILE`.
 * @param {NodeJS.ProcessEnv} env
 * @param {string} [bundle]
 */
export function defineCommand(env, bundle) {
  const file = env.CLAUDE_ENV_FILE
  const root = env.CLAUDE_PLUGIN_ROOT
  if (!file || (!root && !bundle)) return
  const target = bundle ?? `${/** @type {string} */ (root).split("\\").join("/")}/lib/chochin.mjs`
  const posixBundle = target.split("\\").join("/")
  const line = `chochin() { node '${posixBundle.replaceAll("'", "'\\''")}' "$@"; }\n`
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  if (!current.includes(line)) appendFileSync(file, line)
}

/**
 * Dispatches one parsed Claude Code hook payload and returns the exact stdout string to emit ("" on no-op).
 * @param {string} event
 * @param {ClaudeHookInput} input
 * @param {{ stateDir?: string }} [opts]
 * @returns {string}
 */
export function handleClaudeEvent(event, input, opts = {}) {
  const ctx = claudeContext(opts)
  const scope = claudeScope(input)

  switch (event) {
    case "session-start": {
      const context = onSessionStart(
        {
          scope,
          workspaceDirs: input.cwd ? [input.cwd] : [],
          isCompact: input.source === "compact",
        },
        ctx,
      )
      return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }) : ""
    }
    case "pre-edit": {
      const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
      if (!file) return ""
      const { deny, reason } = onPreEdit({ scope, files: [file], cwd: input.cwd }, ctx)
      if (!deny) return ""
      return JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: reason,
        },
      })
    }
    case "post-read": {
      const isBash = input.tool_name === "Bash"
      const context = onPostRead(
        {
          scope,
          files: isBash ? [] : [input.tool_input?.file_path ?? ""].filter(Boolean),
          shellCommand: isBash ? (input.tool_input?.command ?? "") : undefined,
          cwd: input.cwd,
        },
        ctx,
      )
      return context ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: context } }) : ""
    }
    case "pre-invocation": {
      onPreInvocation({ scope }, ctx)
      return ""
    }
    case "stop": {
      const { block, reason } = onStop(
        {
          scope,
          workspaceDirs: input.cwd ? [input.cwd] : [],
          alreadyContinuing: Boolean(input.stop_hook_active),
        },
        ctx,
      )
      return block ? JSON.stringify({ decision: "block", reason }) : ""
    }
    default:
      return ""
  }
}

/**
 * CLI entrypoint for `chochin hook <event> --harness claude`. Fails open (prints nothing, exits 0).
 * @param {string} event
 */
export function main(event) {
  if (event === "session-start") {
    try {
      defineCommand(process.env)
    } catch {
      // CHOCHIN hooks-fail-open: without the command the briefing still reaches the agent
    }
  }
  try {
    /** @type {ClaudeHookInput} */
    const input = JSON.parse(readFileSync(0, "utf8"))
    const out = handleClaudeEvent(event, input)
    if (out) process.stdout.write(out)
  } catch {
    // CHOCHIN hooks-fail-open: a broken hook must never block or disrupt a session
  }
}
