// Thin Claude Code hook adapter: translates snake_case stdin/stdout into calls to `HookEngine`.
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs"
import { resolve, win32 } from "node:path"
import { bundlePath } from "../../core/runtime.ts"
import { toPosix } from "../../core/paths.ts"
import type { HarnessContext, HookEvent, SessionScope } from "../briefing.ts"
import { createDefaultHookEngine, type HookEngine } from "../engine.ts"
import { contentLineFiles } from "../grep.ts"
import { CLAUDE_RULES_DIR } from "../rules.ts"
import { FileSessionStore, type ISessionStore } from "../state.ts"
import { BaseHarnessAdapter, quotePath } from "./base.ts"

/**
 * Most characters one hook output carries: below Claude Code's 10,000-char cap on hook context, past which the agent
 * sees only a 2,000-char preview.
 */
export const CLAUDE_BUDGET = 9000

export interface ClaudeToolInput {
  file_path?: string
  notebook_path?: string
  command?: string
  /**
   * Bash / PowerShell: run in the background as asked. Not consulted: `tool_response.backgroundTaskId` marks every
   * backgrounded call, including one Claude Code moved there itself.
   */
  run_in_background?: boolean
  /** Grep: the search path (a directory or a single file) and what it prints. */
  path?: string
  output_mode?: string
}

export interface ClaudeHookInput {
  session_id?: string
  /** The user prompt being processed: the same on every Stop of one user turn, whichever Stop hook continued it. */
  prompt_id?: string
  agent_id?: string
  cwd?: string
  source?: string
  tool_name?: string
  tool_use_id?: string
  tool_input?: ClaudeToolInput
  tool_response?: unknown
  /**
   * PostToolUseFailure: what failed. A shell command that ran and exited gives a first line `Exit code N`, then what it
   * printed, stdout and stderr interleaved; without that line (the shell did not start) it is a message of Claude
   * Code's own.
   */
  error?: string
  /** PostToolUseFailure: the call was aborted rather than failing on its own. */
  is_interrupt?: boolean
  /** PermissionDenied: why auto mode denied the call. Not read: any denied shell call ran nothing. */
  reason?: string
  /** Stop: Claude Code is already continuing because some Stop hook blocked (chochin's or another's). */
  stop_hook_active?: boolean
  /**
   * Stop: the session's background tasks, `{id, type, status, command}`; a task that ended is no longer listed. Absent
   * when Claude Code cannot reach its task registry: then which tasks run is unknown.
   */
  background_tasks?: unknown
}

/** Claude Code's shell tools: Bash, and PowerShell on Windows. */
const SHELL_TOOLS = new Set(["Bash", "PowerShell"])

export interface ClaudeAdapterOptions {
  store?: ISessionStore
  engine?: HookEngine
  stateDir?: string
  platform?: string
  env?: NodeJS.ProcessEnv
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null
}

/** The bundle as the agent runs it on Windows: from `CLAUDE_PLUGIN_ROOT`, else this bundle's own path. */
function windowsBundle(env: NodeJS.ProcessEnv): string {
  const root = nonEmptyString(env.CLAUDE_PLUGIN_ROOT)
  return root ? win32.join(root, "lib", "chochin.mjs") : bundlePath()
}

/**
 * Claude Code's context. On Windows the agent's primary shell is PowerShell, where the `chochin` function
 * {@link defineCommand} writes for Bash does not exist, so the agent is told to run the bundle with node instead.
 */
export function claudeContext(opts: { platform?: string; env?: NodeJS.ProcessEnv } = {}): HarnessContext {
  const platform = opts.platform ?? process.platform
  const windows = platform === "win32"
  return {
    cliCmd: windows ? `node ${quotePath(windowsBundle(opts.env ?? process.env), platform)}` : "chochin",
    cliOnPath: !windows,
    skillName: "chochin:maintain",
    delivery: "inline",
    nativeRuleDirs: [CLAUDE_RULES_DIR],
    nativeRulesOnShellView: true,
    searchNamesOnly: true,
    budget: CLAUDE_BUDGET,
  }
}

/** Whether the agent's shell (the hooks inherit Claude Code's environment) is zsh, where `**\/` spans directories. */
export function shellGlobstar(shell: string | undefined): boolean {
  return /(^|[\\/])zsh(\.exe)?$/i.test(shell ?? "")
}

/** The Grep tool input fields that decide whether, and where, it read. */
export interface GrepInput {
  readonly path?: unknown
  readonly output_mode?: unknown
}

function statIs(abs: string, kind: "file" | "dir"): boolean {
  try {
    const st = statSync(abs)
    return kind === "file" ? st.isFile() : st.isDirectory()
  } catch {
    return false
  }
}

/**
 * Absolute paths of the files a Grep call printed lines from, or `[]` when it printed none (`files_with_matches`, the
 * default, and `count` list names). In content mode `filenames` is empty: each line starts with its path, then `:`
 * (a match) or `-` (a context line), with or without a line number; `--` separates groups. Paths are relative to the
 * search path or `cwd`. A search of a single file may print no path at all, so that file is the read.
 */
export function grepReadFiles(input: GrepInput, response: unknown, cwd: string): string[] {
  if (input.output_mode !== "content") return []
  const res =
    response !== null && typeof response === "object" && !Array.isArray(response)
      ? (response as Record<string, unknown>)
      : {}
  if (res.numLines === 0) return []
  const content = typeof res.content === "string" ? res.content : ""

  const searchPath = typeof input.path === "string" && input.path.length > 0 ? resolve(cwd, input.path) : null
  if (searchPath && statIs(searchPath, "file")) return content.trim().length > 0 ? [searchPath] : []

  const bases = [searchPath && statIs(searchPath, "dir") ? searchPath : null, cwd].filter((b): b is string => !!b)
  const named = Array.isArray(res.filenames)
    ? res.filenames.filter((n): n is string => typeof n === "string" && n.length > 0)
    : []
  return contentLineFiles(content, bases, named)
}

/** `tool_response.backgroundTaskId` of a shell call that went to the background, or null. */
function backgroundTaskId(response: unknown): string | null {
  if (response === null || typeof response !== "object" || Array.isArray(response)) return null
  return nonEmptyString((response as Record<string, unknown>).backgroundTaskId)
}

/**
 * `tool_response.stdout` of a shell call, `""` included (a search that printed nothing read nothing): the lines a
 * search printed name the files it read. Undefined when the response carries none.
 */
function shellStdout(response: unknown): string | undefined {
  if (response === null || typeof response !== "object" || Array.isArray(response)) return undefined
  const out = (response as Record<string, unknown>).stdout
  return typeof out === "string" ? out : undefined
}

/** The `Exit code N` line a shell call that ran and exited starts its PostToolUseFailure `error` with. */
const EXIT_CODE_LINE = /^Exit code -?\d+[^\S\r\n]*(?:\r?\n|$)/
/** A line Claude Code adds to a call it stopped for running too long. */
const TIMED_OUT_LINE = /^Command timed out after /m

/**
 * What a failed shell call printed, from its PostToolUseFailure `error`: the text after the `Exit code N` line. `""`
 * for a call that was aborted or timed out, or whose `error` has no such line (its output, if any, is not known to be
 * whole).
 */
export function failedShellOutput(input: Pick<ClaudeHookInput, "error" | "is_interrupt">): string {
  if (input.is_interrupt === true || typeof input.error !== "string") return ""
  const exit = EXIT_CODE_LINE.exec(input.error)
  if (!exit) return ""
  const rest = input.error.slice(exit[0].length)
  return TIMED_OUT_LINE.test(rest) ? "" : rest
}

/**
 * Ids of the background tasks a Stop input lists as running (Claude Code drops a task from the list once it ended), or
 * undefined when the input carries no list: which tasks run is then unknown, and none is compared.
 */
export function runningTaskIds(tasks: unknown): string[] | undefined {
  if (!Array.isArray(tasks)) return undefined
  const ids: string[] = []
  for (const task of tasks) {
    if (task === null || typeof task !== "object" || Array.isArray(task)) continue
    const { id, status } = task as Record<string, unknown>
    const taskId = nonEmptyString(id)
    if (taskId && status === "running") ids.push(taskId)
  }
  return ids
}

export function claudeScope(input: ClaudeHookInput): SessionScope {
  const sessionKey = nonEmptyString(input.session_id)
  const agentId = nonEmptyString(input.agent_id)
  const agentKey = sessionKey ? (agentId ? `${sessionKey}\0${agentId}` : sessionKey) : null
  return { agentKey, sessionKey }
}

/**
 * Defines `chochin` in Claude Code's Bash session by appending a shell function pointing at the bundle. Not on Windows:
 * PowerShell takes the env file's variables only when every line is a plain assignment, so a function line there would
 * cost every PowerShell command the session's variables (the agent is told `node "<bundle>"` instead).
 */
export function defineCommand(env: NodeJS.ProcessEnv, bundle?: string, platform: string = process.platform): void {
  if (platform === "win32") return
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
  readonly context: HarnessContext
  private readonly platform: string
  private readonly env: NodeJS.ProcessEnv

  constructor(opts: ClaudeAdapterOptions = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)))
    this.platform = opts.platform ?? process.platform
    this.env = opts.env ?? process.env
    this.context = claudeContext({ platform: this.platform, env: this.env })
  }

  protected override beforeStdin(event: HookEvent): void {
    if (event !== "session-start") return
    defineCommand(this.env, undefined, this.platform)
  }

  noop(_event: HookEvent): string {
    return ""
  }

  handle(event: HookEvent, input: ClaudeHookInput): string {
    const scope = claudeScope(input)
    const cwd = nonEmptyString(input.cwd) ?? undefined
    // Relative paths resolve against the session's cwd; Claude Code runs a command hook there, so the hook's own cwd
    // stands in when the input names none.
    const base = cwd ?? process.cwd()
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
      case "subagent-start": {
        // The same orientation for a spawned subagent, clearing nothing: its briefings are keyed by its own agent_id.
        const context = this.engine.onSessionStart({ scope, workspaceDirs: cwd ? [cwd] : [] }, this.context)
        return context
          ? JSON.stringify({ hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: context } })
          : ""
      }
      case "pre-edit": {
        const file = nonEmptyString(toolInput?.file_path) ?? nonEmptyString(toolInput?.notebook_path)
        if (!file) return ""
        const { deny, reason, context } = this.engine.onPreEdit({ scope, files: [file], cwd: base }, this.context)
        if (!deny) {
          // No permissionDecision: the write goes through the user's normal permission flow, only with context added.
          return context
            ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: context } })
            : ""
        }
        return JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: reason,
          },
        })
      }
      case "pre-shell": {
        const command = nonEmptyString(toolInput?.command)
        if (toolName && SHELL_TOOLS.has(toolName) && command) {
          this.engine.onPreShell({ scope, command, toolUseId: nonEmptyString(input.tool_use_id), cwd: base })
        }
        return ""
      }
      case "shell-denied": {
        // PermissionDenied (auto mode refused the call): it never ran. No output, so the denial stands as it is.
        this.engine.onShellDenied({ scope, toolUseId: nonEmptyString(input.tool_use_id) })
        return ""
      }
      case "post-read":
      case "post-failure": {
        // post-failure is PostToolUseFailure on a shell tool: a command that exited non-zero may still have changed files.
        const failed = event === "post-failure"
        const isShell = toolName !== null && SHELL_TOOLS.has(toolName)
        if (failed && !isShell) return ""
        if (!isShell) {
          // Grep reads only in content mode, and names its files in the output lines, not in tool_input.
          const search = toolName === "Grep"
          const files = search
            ? grepReadFiles(toolInput ?? {}, input.tool_response, base)
            : [nonEmptyString(toolInput?.file_path)].filter((f): f is string => f !== null)
          const context = this.engine.onPostRead({ scope, files, search, cwd: base }, this.context)
          return context
            ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: context } })
            : ""
        }
        const { block, notes, briefing } = this.engine.onShellCall(
          {
            scope,
            toolUseId: nonEmptyString(input.tool_use_id),
            // A backgroundTaskId marks a command still running, whether asked for (run_in_background) or moved there by
            // Claude Code (past its timeout, or to deliver a message). A failed call is not running.
            taskId: failed ? null : backgroundTaskId(input.tool_response),
            command: nonEmptyString(toolInput?.command) ?? "",
            shellKind: toolName === "PowerShell" ? "powershell" : "posix",
            // A failed `&&` chain still names the files a search in it printed.
            output: failed ? failedShellOutput(input) : shellStdout(input.tool_response),
            // It showed nothing whole either: a `chochin show` that failed (not found, say) marks no record known.
            failed,
            // PostToolUseFailure takes no decision, so only PostToolUse's shell message blocks.
            blocks: !failed,
            globstar: shellGlobstar(this.env.SHELL),
            cwd: base,
          },
          this.context,
        )
        if (failed) {
          // PostToolUseFailure takes no decision: the shell message goes in the context, after the queued items.
          const text = [notes, block, briefing].filter(Boolean).join("\n")
          return text
            ? JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUseFailure", additionalContext: text } })
            : ""
        }
        const context = [notes, briefing].filter(Boolean).join("\n")
        const out: Record<string, unknown> = {}
        if (block) Object.assign(out, { decision: "block", reason: block })
        if (context) out.hookSpecificOutput = { hookEventName: "PostToolUse", additionalContext: context }
        return Object.keys(out).length > 0 ? JSON.stringify(out) : ""
      }
      case "stop": {
        const promptId = nonEmptyString(input.prompt_id)
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: cwd ? [cwd] : [],
            // Set after any Stop hook's block, not only chochin's.
            alreadyContinuing: Boolean(input.stop_hook_active),
            stopTurnKey: promptId && scope.sessionKey ? promptId : undefined,
            runningTasks: runningTaskIds(input.background_tasks),
          },
          this.context,
        )
        return block ? JSON.stringify({ decision: "block", reason }) : ""
      }
      default:
        // An event only another harness sends.
        return this.noop(event)
    }
  }
}
