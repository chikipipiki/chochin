// @ts-check
// Thin Antigravity (`agy`) hook adapter: translates camelCase stdin/stdout into calls to `lifecycle.mjs`.
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { bundlePath } from "../../core/runtime.mjs"
import { onPostRead, onPreEdit, onPreInvocation, onSessionStart, onStop } from "../lifecycle.mjs"
import { readSession, withSession } from "../state.mjs"

const EDIT_TOOLS = new Set(["edit_file", "write_file", "write_to_file", "replace_file_content", "multi_replace_file_content"])
const READ_TOOLS = new Set(["read_file", "view_file"])
const SHELL_TOOLS = new Set(["run_command"])

/**
 * @typedef {{
 *   conversationId?: string,
 *   workspacePaths?: string[],
 *   cwd?: string,
 *   isCompact?: boolean,
 *   source?: string,
 *   toolCall?: { name?: string, args?: Record<string, any> | string },
 *   terminationReason?: string,
 *   continuationActive?: boolean,
 *   executionNum?: number,
 *   lastUserInput?: string,
 *   fullyIdle?: boolean,
 * }} AgyHookInput
 */

/** OS-safe quoting for embedding a bundle path in a `node <path>` CLI string. @param {string} path @param {string} [platform] */
export function quotePath(path, platform = process.platform) {
  if (platform === "win32") return `"${path.replaceAll('"', '\\"')}"`
  return `'${path.replaceAll("'", "'\\''")}'`
}

/** @param {{ stateDir?: string, bundle?: string, platform?: string }} [opts] @returns {import("../briefing.mjs").HarnessContext} */
export function agyContext(opts = {}) {
  const bundle = opts.bundle ?? bundlePath()
  return {
    harness: "agy",
    cliCmd: `node ${quotePath(bundle, opts.platform)}`,
    skillName: "maintaining-decisions",
    delivery: "deferred",
    nativeRuleDirs: [],
    stateDir: opts.stateDir,
  }
}

/** @param {AgyHookInput} input @returns {import("../briefing.mjs").SessionScope} */
export function agyScope(input) {
  const id = input.conversationId ?? null
  return { agentKey: id, sessionKey: id }
}

/** @param {AgyHookInput} input @returns {string[]} */
function workspaceDirsOf(input) {
  const paths = Array.isArray(input.workspacePaths) ? input.workspacePaths : []
  return input.cwd ? [...paths, input.cwd] : [...paths]
}

/** @param {AgyHookInput["toolCall"]} toolCall @returns {Record<string, any>} */
function parseToolArgs(toolCall) {
  const raw = toolCall?.args
  if (!raw) return {}
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" ? parsed : {}
    } catch {
      return {}
    }
  }
  return typeof raw === "object" ? raw : {}
}

/** Valid event-appropriate no-op JSON for `agy` (also emitted on fail-open catch). @param {string} event */
export function agyNoopOutput(event) {
  if (event === "pre-edit" || event === "stop") return JSON.stringify({ decision: "allow" })
  return "{}"
}

/**
 * Dispatches one parsed `agy` hook payload and returns the exact stdout JSON string.
 * @param {string} event
 * @param {AgyHookInput} input
 * @param {{ stateDir?: string, bundle?: string, platform?: string }} [opts]
 * @returns {string}
 */
export function handleAgyEvent(event, input, opts = {}) {
  const ctx = agyContext(opts)
  const scope = agyScope(input)
  const dirs = workspaceDirsOf(input)
  const cwd = input.cwd || dirs[0]

  switch (event) {
    case "session-start": {
      const text = onSessionStart(
        {
          scope,
          workspaceDirs: dirs,
          isCompact: Boolean(input.isCompact || input.source === "compact"),
        },
        ctx,
      )
      return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}"
    }
    case "pre-edit": {
      const name = input.toolCall?.name
      if (name && !EDIT_TOOLS.has(name)) return JSON.stringify({ decision: "allow" })
      const args = parseToolArgs(input.toolCall)
      const file = args.Path || args.TargetFile || args.file_path
      if (typeof file !== "string" || !file) return JSON.stringify({ decision: "allow" })
      const { deny, reason } = onPreEdit({ scope, files: [file], cwd }, ctx)
      return deny ? JSON.stringify({ decision: "deny", reason }) : JSON.stringify({ decision: "allow" })
    }
    case "post-read": {
      const name = input.toolCall?.name ?? ""
      const args = parseToolArgs(input.toolCall)
      if (READ_TOOLS.has(name)) {
        const file = args.Path || args.AbsolutePath || args.file_path
        if (typeof file === "string" && file) onPostRead({ scope, files: [file], cwd }, ctx)
      } else if (SHELL_TOOLS.has(name)) {
        const command = args.CommandLine || args.command
        if (typeof command === "string" && command) onPostRead({ scope, shellCommand: command, cwd }, ctx)
      }
      return "{}"
    }
    case "pre-invocation": {
      const text = onPreInvocation({ scope }, ctx)
      return text ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] }) : "{}"
    }
    case "stop": {
      if (input.fullyIdle === false) return JSON.stringify({ decision: "allow" })
      if (input.continuationActive || (typeof input.executionNum === "number" && input.executionNum > 0)) {
        return JSON.stringify({ decision: "allow" })
      }
      if (input.terminationReason && input.terminationReason !== "NO_TOOL_CALL") {
        return JSON.stringify({ decision: "allow" })
      }
      const { block, reason } = onStop({ scope, workspaceDirs: dirs, alreadyContinuing: false }, ctx)
      if (!block) {
        if (scope.sessionKey && readSession(scope.sessionKey, ctx.stateDir).lastStopBlock) {
          withSession(
            scope.sessionKey,
            (state) => {
              delete state.lastStopBlock
            },
            ctx.stateDir,
          )
        }
        return JSON.stringify({ decision: "allow" })
      }
      if (scope.sessionKey) {
        const stopSig = createHash("sha256")
          .update(`${input.lastUserInput ?? ""}\0${reason}`)
          .digest("hex")
          .slice(0, 24)
        const alreadyBlocked = withSession(
          scope.sessionKey,
          (state) => {
            if (state.lastStopBlock === stopSig) return true
            state.lastStopBlock = stopSig
            return false
          },
          ctx.stateDir,
        )
        if (alreadyBlocked) return JSON.stringify({ decision: "allow" })
      }
      return JSON.stringify({ decision: "continue", reason })
    }
    default:
      return agyNoopOutput(event)
  }
}

/** CLI entrypoint for `chochin hook <event> --harness agy`. Fails open with valid no-op JSON. @param {string} event */
export function main(event) {
  try {
    /** @type {AgyHookInput} */
    const input = JSON.parse(readFileSync(0, "utf8"))
    process.stdout.write(handleAgyEvent(event, input))
  } catch {
    // CHOCHIN hooks-fail-open: a broken hook must never block or disrupt a session
    process.stdout.write(agyNoopOutput(event))
  }
}
