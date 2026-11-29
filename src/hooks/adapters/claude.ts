// Thin Claude Code hook adapter: translates snake_case stdin/stdout into calls to `HookEngine`.
import { appendFileSync, existsSync, readFileSync } from "node:fs"
import { toPosix } from "../../core/paths.ts"
import type { HarnessContext, HookEvent, SessionScope } from "../briefing.ts"
import { createDefaultHookEngine, type HookEngine } from "../engine.ts"
import { CLAUDE_RULES_DIR } from "../rules.ts"
import { FileSessionStore, type ISessionStore } from "../state.ts"
import { BaseHarnessAdapter } from "./base.ts"

export interface ClaudeToolInput {
  file_path?: string
  notebook_path?: string
  command?: string
}

export interface ClaudeHookInput {
  session_id?: string
  agent_id?: string
  cwd?: string
  source?: string
  tool_name?: string
  tool_input?: ClaudeToolInput
  stop_hook_active?: boolean
}

export interface ClaudeAdapterOptions {
  store?: ISessionStore
  engine?: HookEngine
  stateDir?: string
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null
}

export function claudeContext(): HarnessContext {
  return {
    harness: "claude",
    cliCmd: "chochin",
    skillName: "chochin:chochin-maintain",
    delivery: "inline",
    nativeRuleDirs: [CLAUDE_RULES_DIR],
  }
}

export function claudeScope(input: ClaudeHookInput): SessionScope {
  const sessionKey = nonEmptyString(input.session_id)
  const agentId = nonEmptyString(input.agent_id)
  const agentKey = sessionKey ? (agentId ? `${sessionKey}\0${agentId}` : sessionKey) : null
  return { agentKey, sessionKey }
}

/**
 * Defines `chochin` in Claude Code's session shell by appending a shell function pointing at the bundle.
 */
export function defineCommand(env: NodeJS.ProcessEnv, bundle?: string): void {
  const file = env.CLAUDE_ENV_FILE
  const root = env.CLAUDE_PLUGIN_ROOT
  if (!file || (!root && !bundle)) return
  const target = bundle ?? `${toPosix(root ?? "")}/lib/chochin.mjs`
  const posixBundle = toPosix(target)
  const line = `chochin() { node '${posixBundle.replaceAll("'", "'\\''")}' "$@"; }\n`
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  if (!current.includes(line)) {
    const prefix = current.length > 0 && !current.endsWith("\n") ? "\n" : ""
    appendFileSync(file, `${prefix}${line}`)
  }
}

export class ClaudeAdapter extends BaseHarnessAdapter<ClaudeHookInput> {
  readonly name = "claude" as const
  readonly context: HarnessContext = claudeContext()

  constructor(opts: ClaudeAdapterOptions = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)))
  }

  protected override beforeStdin(event: HookEvent): void {
    if (event !== "session-start") return
    defineCommand(process.env)
  }

  noop(_event: HookEvent): string {
    return ""
  }

  handle(event: HookEvent, input: ClaudeHookInput): string {
    const scope = claudeScope(input)
    const cwd = nonEmptyString(input.cwd) ?? undefined
    const toolName = nonEmptyString(input.tool_name)
    const toolInput =
      input.tool_input !== null && typeof input.tool_input === "object" && !Array.isArray(input.tool_input)
        ? input.tool_input
        : undefined

    switch (event) {
      case "session-start": {
        const context = this.engine.onSessionStart(
          {
            scope,
            workspaceDirs: cwd ? [cwd] : [],
            isCompact: input.source === "compact",
          },
          this.context,
        )
        return context
          ? JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } })
          : ""
      }
      case "pre-edit": {
        const file = nonEmptyString(toolInput?.file_path) ?? nonEmptyString(toolInput?.notebook_path)
        if (!file) return ""
        const { deny, reason } = this.engine.onPreEdit({ scope, files: [file], cwd }, this.context)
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
        const isBash = toolName === "Bash"
        const file = nonEmptyString(toolInput?.file_path)
        const command = nonEmptyString(toolInput?.command)
        const context = this.engine.onPostRead(
          {
            scope,
            files: isBash || !file ? [] : [file],
            shellCommand: isBash ? (command ?? "") : undefined,
            cwd,
          },
          this.context,
        )
        return context
          ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: context } })
          : ""
      }
      case "stop": {
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: cwd ? [cwd] : [],
            alreadyContinuing: Boolean(input.stop_hook_active),
          },
          this.context,
        )
        return block ? JSON.stringify({ decision: "block", reason }) : ""
      }
      case "pre-invocation":
        return ""
    }
  }
}
