// Thin Antigravity (`agy`) hook adapter: translates camelCase stdin/stdout into calls to `HookEngine`.
import { bundlePath } from "../../core/runtime.ts"
import type { HarnessContext, HookEvent, SessionScope } from "../briefing.ts"
import { createDefaultHookEngine, type HookEngine } from "../engine.ts"
import { FileSessionStore, type ISessionStore } from "../state.ts"
import { BaseHarnessAdapter } from "./base.ts"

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
  name?: string
  args?: Record<string, unknown> | string
}

export interface AgyHookInput {
  conversationId?: string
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
}

export interface AgyAdapterOptions {
  store?: ISessionStore
  engine?: HookEngine
  stateDir?: string
  bundle?: string
  platform?: string
}

/** OS-safe quoting for embedding a bundle path in a `node <path>` CLI string. */
export function quotePath(path: string, platform: string = process.platform): string {
  if (platform === "win32") return `"${path.replaceAll('"', '\\"')}"`
  return `'${path.replaceAll("'", "'\\''")}'`
}

export function agyContext(opts: { bundle?: string; platform?: string } = {}): HarnessContext {
  const bundle = opts.bundle ?? bundlePath()
  return {
    harness: "agy",
    cliCmd: `node ${quotePath(bundle, opts.platform)}`,
    skillName: "chochin-maintain",
    delivery: "deferred",
    nativeRuleDirs: [],
  }
}

export function agyScope(input: AgyHookInput): SessionScope {
  const id = firstString(input.conversationId)
  return { agentKey: id, sessionKey: id }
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

function firstString(...values: unknown[]): string | null {
  for (const v of values) {
    if (typeof v === "string" && v.length > 0) return v
  }
  return null
}

export class AgyAdapter extends BaseHarnessAdapter<AgyHookInput> {
  readonly name = "agy" as const
  readonly context: HarnessContext

  constructor(opts: AgyAdapterOptions = {}) {
    super(opts.engine ?? createDefaultHookEngine(opts.store ?? new FileSessionStore(opts.stateDir)))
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
      case "post-read": {
        const name = firstString(input.toolCall?.name) ?? ""
        const args = parseToolArgs(input.toolCall)
        if (READ_TOOLS.has(name)) {
          const file = firstString(args.Path, args.AbsolutePath, args.file_path)
          if (file) this.engine.onPostRead({ scope, files: [file], cwd }, this.context)
        } else if (SHELL_TOOLS.has(name)) {
          const command = firstString(args.CommandLine, args.command)
          if (command) this.engine.onPostRead({ scope, shellCommand: command, cwd }, this.context)
        }
        return "{}"
      }
      case "pre-invocation": {
        const text = this.engine.onPreInvocation({ scope }, this.context)
        return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}"
      }
      case "stop": {
        if (input.fullyIdle === false) return JSON.stringify({ decision: "allow" })
        if (input.continuationActive || (typeof input.executionNum === "number" && input.executionNum > 0)) {
          return JSON.stringify({ decision: "allow" })
        }
        const terminationReason = firstString(input.terminationReason)
        if (terminationReason && terminationReason !== "NO_TOOL_CALL") {
          return JSON.stringify({ decision: "allow" })
        }
        const lastUserInput = typeof input.lastUserInput === "string" ? input.lastUserInput : ""
        const { block, reason } = this.engine.onStop(
          {
            scope,
            workspaceDirs: dirs,
            alreadyContinuing: false,
            stopTurnKey: scope.sessionKey ? lastUserInput : undefined,
          },
          this.context,
        )
        return block ? JSON.stringify({ decision: "continue", reason }) : JSON.stringify({ decision: "allow" })
      }
    }
  }
}
