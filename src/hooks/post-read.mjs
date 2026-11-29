// @ts-check
// Claude Code PostToolUse hook on Read and Bash: the ADRs for the files an agent reads, and for a Bash read
// the path-scoped rules a Read would load, come back with the output, each once per agent; failures print nothing.
import { existsSync, readFileSync, statSync } from "node:fs"
import { resolve } from "node:path"
import { findRoot, locate } from "../config.mjs"
import { SLUG_RE, recordDir } from "../load.mjs"
import { ruleBriefing } from "./rules.mjs"
import { briefing, noteKnown, openSession } from "./session.mjs"

/**
 * Absolute paths of the existing repo files a command names (`cat x`, `sed -n … x`, `git mv x y`).
 * Directories are skipped, so `grep -r src/` doesn't brief on everything under it. A `cd <dir>` inside the
 * command moves the base that later relative words resolve against, as in `cd ../other-worktree && cat src/x.cs`.
 * @param {string} cwd @param {string} command
 */
function filesIn(cwd, command) {
  const words = command.split(/[\s;|&<>()'"`=,]+/).filter((word) => word.length > 0)
  let base = cwd
  /** @type {string[]} */
  const files = []
  for (let i = 0; i < words.length; i++) {
    if (words[i].startsWith("-")) continue
    const abs = resolve(base, words[i])
    if (!existsSync(abs)) continue
    if (words[i - 1] === "cd") {
      if (statSync(abs).isDirectory()) base = abs
    } else if (statSync(abs).isFile()) {
      files.push(abs)
    }
  }
  return files
}

/**
 * The words after the tool's name in a command (`chochin set <slug>`, `pnpm chochin …`, `node tools/chochin.mjs …`)
 * that could be record slugs, and the repo they're in: `-C <dir>`'s, or the cwd's.
 * @param {string} cwd @param {string} command
 */
function slugsInChochinCommands(cwd, command) {
  const words = command.split(/[\s;|&<>()'"`=,]+/)
  const at = words.findIndex((word) => /(^|\/)chochin(\.mjs)?$/.test(word))
  if (at === -1) return null
  const args = words.slice(at + 1)
  const root = args[0] === "-C" && args[1] ? findRoot(resolve(cwd, args[1])) : findRoot(cwd)
  return root ? { root, slugs: args.filter((word) => SLUG_RE.test(word)) } : null
}

/**
 * The context to add after a Read or Bash call, or "" when nothing new applies.
 * @param {import("./session.mjs").HookInput & { tool_name?: string, tool_input?: { file_path?: string, command?: string } }} input
 * @param {{ stateDir?: string }} [opts]
 */
export function postRead(input, opts = {}) {
  const { cwd, tool_input: toolInput } = input
  if (!cwd || !toolInput) return ""
  const files = input.tool_name === "Bash" ? filesIn(cwd, toolInput.command ?? "") : [toolInput.file_path ?? ""]

  /** @type {Map<string, string[]>} */
  const byRoot = new Map()
  /** @type {Map<string, string[]>} */
  const allByRoot = new Map()
  // An agent that reads a record, or runs `chochin` on it, knows it: being told again would be noise.
  /** @type {{ root: string, slugs: string[] }[]} */
  const known = []
  const command = input.tool_name === "Bash" ? slugsInChochinCommands(cwd, toolInput.command ?? "") : null
  if (command) known.push(command)
  for (const file of files.filter(Boolean)) {
    const found = locate(cwd, file)
    if (!found) continue
    allByRoot.set(found.root, [...(allByRoot.get(found.root) ?? []), found.rel])
    const dir = recordDir(found.root)
    const record = found.rel.startsWith(`${dir}/`) ? found.rel.slice(dir.length + 1).match(/^([^/]+)\.md$/) : null
    if (record) known.push({ root: found.root, slugs: [record[1]] })
    else byRoot.set(found.root, [...(byRoot.get(found.root) ?? []), found.rel])
  }
  if (allByRoot.size === 0 && known.length === 0) return ""

  const session = openSession(input, opts.stateDir)
  known.forEach(({ root, slugs }) => noteKnown(session.state, root, slugs))
  const lines = [...byRoot].flatMap(([root, rels]) => briefing(root, rels, session.state))
  const rules = [...allByRoot].flatMap(([root, rels]) => ruleBriefing(root, rels, session.state, input.tool_name === "Bash"))
  session.save()
  const out = []
  if (lines.length > 0) out.push("Records that apply to what you just read (each is told once; chochin show <slug> prints one in full, chochin for <path> lists them again):", ...lines)
  if (rules.length > 0) out.push("Rules that apply to what you just read (each is told once):", ...rules)
  return out.join("\n")
}

/** `chochin hook post-read`: reads the hook input from stdin, writes the briefing to stdout. */
export function main() {
  try {
    const context = postRead(JSON.parse(readFileSync(0, "utf8")))
    if (context) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: context } }))
    }
  } catch {
    // CHOCHIN hooks-fail-open: a broken tool must never get in the way of reading
  }
}
