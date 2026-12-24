// Thin Antigravity (`agy`) hook adapter: translates camelCase stdin/stdout into calls to `HookEngine`.
import { createHash } from "node:crypto"
import { isAbsolute, resolve } from "node:path"
import { bundlePath } from "../../core/runtime.ts"
import type { HarnessContext, HookEvent, SessionScope } from "../briefing.ts"
import { createDefaultHookEngine, type HookEngine } from "../engine.ts"
import { FileSessionStore, type ISessionStore } from "../state.ts"
import { BaseHarnessAdapter, quotePath, shellGlobstar } from "./base.ts"

export { quotePath }

/** Most characters one hook output carries; agy's own limit on injected steps is not documented, so Claude Code's. */
export const AGY_BUDGET = 9000

const EDIT_TOOLS = new Set([
  "edit_file",
  "write_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
])
const READ_TOOLS = new Set(["read_file", "view_file"])
const SHELL_TOOLS = new Set(["run_command"])

export interface AgyToolCall {
  id?: string
  name?: string
  args?: Record<string, unknown> | string
}

export interface AgyHookInput {
  conversationId?: string
  rootConversationId?: string
  workspacePaths?: string[]
  cwd?: string
  isCompact?: boolean
  source?: string
  toolCall?: AgyToolCall
  terminationReason?: string
  continuationActive?: boolean
  executionNum?: number
  lastUserInput?: string
  fullyIdle?: boolean
  /**
   * PostToolUse: the tool call's text output, empty for a tool that returns none. For `run_command`,
   * `Command exited with code N.` then, if it printed anything, `Command output:` and the output.
   */
  result?: string
  /** PostToolUse: the tool call's error, empty on success. */
  error?: string
}

export interface AgyAdapterOptions {
  store?: ISessionStore
  engine?: HookEngine
  stateDir?: string
  bundle?: string
  platform?: string
  env?: NodeJS.ProcessEnv
}

export function agyContext(opts: { bundle?: string; platform?: string } = {}): HarnessContext {
  const bundle = opts.bundle ?? bundlePath()
  return {
    // A plugin cannot put a command on the agent's PATH.
    cliCmd: `node ${quotePath(bundle, opts.platform)}`,
    cliOnPath: false,
    skillName: "maintain",
    delivery: "deferred",
    nativeRuleDirs: [],
    nativeRulesOnShellView: false,
    // Live probe verified agy shows PreToolUse deny reasons to the agent.
    searchNamesOnly: true,
    budget: AGY_BUDGET,
  }
}

export function agyScope(input: AgyHookInput): SessionScope {
  const id = firstString(input.conversationId)
  const root = firstString(input.rootConversationId)
  return { agentKey: id, sessionKey: id, parentSessionKey: root && root !== id ? root : null }
}

function workspaceDirsOf(input: AgyHookInput): string[] {
  const paths = Array.isArray(input.workspacePaths)
    ? input.workspacePaths.filter((p): p is string => typeof p === "string" && p.length > 0)
    : []
  const cwd = firstString(input.cwd)
  return cwd ? [...paths, cwd] : [...paths]
}

function parseToolArgs(toolCall: AgyToolCall | undefined): Record<string, unknown> {
  const raw = toolCall?.args
  if (!raw) return {}
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw)
      return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }
  return typeof raw === "object" && !Array.isArray(raw) ? raw : {}
}

/**
 * Key pairing a shell call's PreToolUse start time with its PostToolUse: the tool call id when agy sends one,
 * otherwise the command line (identical commands in flight at once then share one entry).
 */
function shellCallKey(toolCall: AgyToolCall | undefined, command: string): string {
  const id = firstString(toolCall?.id)
  return id ? `id:${id}` : `cmd:${createHash("sha256").update(command).digest("hex").slice(0, 24)}`
}

function firstString(...values: unknown[]): string | null {
  for (const v of values) {
    if (typeof v === "string" && v.length > 0) return v
  }
  return null
}

const TRUNCATION_BANNER = /^The tool's output was truncated[^\n]*\r?\n\r?\nHere is a preview[^\n]*:(?:[^\S\n]*\r?\n)+/
const DURATION_HEADER = /^Duration:[^\n]*(?:[^\S\n]*\r?\n)+/
const EXIT_HEADER = /^Command exited with code (-?\d+)\.[^\S\n]*(?:\r?\n|$)/
const OUTPUT_HEADER = /^\s*Command output:[^\S\n]*(?:\r?\n|$)/

function stripAgyShellPrefix(result: string): string {
  let text = result
  const truncated = TRUNCATION_BANNER.exec(text)
  if (truncated) text = text.slice(truncated[0].length)
  const duration = DURATION_HEADER.exec(text)
  if (duration) text = text.slice(duration[0].length)
  return text
}

/**
 * What a `run_command` printed, from its PostToolUse `result`: the part after agy's `Command exited with code N.` and
 * `Command output:` lines, `""` when there is none (a search that printed nothing read nothing), the whole `result` when
 * it lacks those lines. Undefined when the input carries no `result` and no `error`: the output is then unknown.
 */
export function agyShellOutput(input: Pick<AgyHookInput, "result" | "error">): string | undefined {
  const { result } = input
  if (typeof result !== "string") return firstString(input.error) ? "" : undefined
  const stripped = stripAgyShellPrefix(result)
  const exit = EXIT_HEADER.exec(stripped)
  if (!exit) return result
  const rest = stripped.slice(exit[0].length)
  const output = OUTPUT_HEADER.exec(rest)
  return output ? rest.slice(output[0].length) : ""
}

/** Whether a `run_command` failed: its PostToolUse `error` is set, or its `result` reports a non-zero exit code. */
export function agyShellFailed(input: Pick<AgyHookInput, "result" | "error">): boolean {
  if (firstString(input.error)) return true
  if (typeof input.result !== "string") return false
  const exit = EXIT_HEADER.exec(stripAgyShellPrefix(input.result))
  return exit !== null && Number(exit[1]) !== 0
}

/**
 * The directory a `run_command` runs in: its `Cwd` argument (resolved against the workspace cwd), else that cwd.
 * Undefined when neither gives an absolute directory: the hook's own cwd is the plugin folder, not the agent's.
 */
function shellCwd(args: Record<string, unknown>, cwd: string | undefined): string | undefined {
  const dir = firstString(args.Cwd, args.cwd)
  if (!dir) return cwd
  if (isAbsolute(dir)) return dir
  return cwd ? resolve(cwd, dir) : undefined
}

export class AgyAdapter extends BaseHarnessAdapter<AgyHookInput> {
  readonly name = "agy" as const
  readonly context: HarnessContext
  private readonly env: NodeJS.ProcessEnv

  constructor(opts: AgyAdapterOptions = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)))
    this.env = opts.env ?? process.env
    this.context = agyContext(opts)
  }

  noop(event: HookEvent): string {
    if (event === "pre-edit" || event === "stop") return JSON.stringify({ decision: "allow" })
    return "{}"
  }

  handle(event: HookEvent, input: AgyHookInput): string {
    const scope = agyScope(input)
    const dirs = workspaceDirsOf(input)
    const cwd = firstString(input.cwd) ?? dirs[0]

    switch (event) {
      case "session-start": {
        const text = this.engine.onSessionStart(
          {
            scope,
            workspaceDirs: dirs,
            isCompact: Boolean(input.isCompact || input.source === "compact"),
          },
          this.context,
        )
        return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}"
      }
      case "pre-edit": {
        const name = firstString(input.toolCall?.name)
        if (name && !EDIT_TOOLS.has(name)) return JSON.stringify({ decision: "allow" })
        const args = parseToolArgs(input.toolCall)
        const file = firstString(args.Path, args.TargetFile, args.file_path)
        if (!file) return JSON.stringify({ decision: "allow" })
        const { deny, reason } = this.engine.onPreEdit({ scope, files: [file], cwd }, this.context)
        return deny ? JSON.stringify({ decision: "deny", reason }) : JSON.stringify({ decision: "allow" })
      }
      case "pre-shell": {
        const name = firstString(input.toolCall?.name) ?? ""
        const args = parseToolArgs(input.toolCall)
        const command = firstString(args.CommandLine, args.command)
        if (SHELL_TOOLS.has(name) && command) {
          this.engine.onPreShell({
            scope,
            command,
            toolUseId: shellCallKey(input.toolCall, command),
            cwd: shellCwd(args, cwd),
          })
        }
        // `{}` equals `allow`, which leaves the normal permission checks in charge (`auto_approve` would skip them).
        return "{}"
      }
      case "post-read": {
        const name = firstString(input.toolCall?.name) ?? ""
        const args = parseToolArgs(input.toolCall)
        if (READ_TOOLS.has(name)) {
          if (!firstString(input.error)) {
            const file = firstString(args.Path, args.AbsolutePath, args.file_path)
            if (file) this.engine.onPostRead({ scope, files: [file], cwd }, this.context)
          }
        } else if (SHELL_TOOLS.has(name)) {
          const command = firstString(args.CommandLine, args.command)
          if (command) {
            // Deferred: the shell-change message, reminders and read briefing are queued for the next PreInvocation.
            this.engine.onShellCall(
              {
                scope,
                toolUseId: shellCallKey(input.toolCall, command),
                command,
                output: agyShellOutput(input),
                failed: agyShellFailed(input),
                globstar: shellGlobstar(this.env.SHELL),
                cwd: shellCwd(args, cwd),
              },
              this.context,
            )
          }
        }
        return "{}"
      }
      case "pre-invocation": {
        const text = this.engine.onPreInvocation({ scope }, this.context)
        return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}"
      }
      case "stop": {
        const terminationReason = firstString(input.terminationReason)
        const lastUserInput = typeof input.lastUserInput === "string" ? input.lastUserInput : ""
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: dirs,
            // A continuation an earlier Stop hook started: `continuationActive` when sent, else `executionNum > 0`.
            alreadyContinuing:
              typeof input.continuationActive === "boolean"
                ? input.continuationActive
                : typeof input.executionNum === "number" && input.executionNum > 0,
            // The agent ended its turn itself (no further tool call), not on an error, cut-off, or active subagent/task
            // (`IsDaemon: true` keeps `fullyIdle: true`, so `fullyIdle: false` means non-daemon work is still running).
            handover: (!terminationReason || terminationReason === "NO_TOOL_CALL") && input.fullyIdle !== false,
            // false: background commands or async tasks are still running.
            idle: typeof input.fullyIdle === "boolean" ? input.fullyIdle : undefined,
            stopTurnKey: scope.sessionKey && lastUserInput ? lastUserInput : undefined,
          },
          this.context,
        )
        return block ? JSON.stringify({ decision: "continue", reason }) : JSON.stringify({ decision: "allow" })
      }
      default:
        // An event only another harness sends.
        return this.noop(event)
    }
  }
}
