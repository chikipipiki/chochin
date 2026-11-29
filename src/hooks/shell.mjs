// @ts-check
// Quote-aware shell command parser that extracts referenced repo files and slugs from chochin invocations.
import { statSync } from "node:fs"
import { resolve } from "node:path"
import { findRoot as defaultFindRoot } from "../config.mjs"
import { SLUG_RE } from "../load.mjs"

const SLUG_SUBCOMMANDS = new Set(["show", "set", "resolve", "supersede", "deprecate", "refs", "new"])

/** Flags on slug-taking subcommands that consume the following token as a value (not a positional slug). */
const VALUE_FLAGS = new Set(["-C", "--status", "--supersedes", "--tags", "--scope", "--exemplar", "--reason"])

const NODE_RUNNERS = new Set(["node", "node.exe"])
const PKG_RUNNERS = new Set(["npx", "npx.cmd", "pnpm", "pnpm.cmd", "yarn", "yarn.cmd", "bunx", "bunx.exe"])
const PKG_RUNNER_SUBCMDS = new Set(["exec", "dlx"])

const DOUBLE_QUOTE_ESCAPES = new Set(['"', "\\", "$", "`", "\n"])
const UNQUOTED_ESCAPES = new Set([" ", "\t", "\n", "\r", ";", "|", "&", "(", ")", "'", '"', "<", ">", "$", "`"])

/**
 * @typedef {{ type: "segment", tokens: string[], redirectOutIndices: Set<number> } | { type: "push" } | { type: "pop" }} ShellNode
 */

/**
 * Splits a shell command into segments on unquoted separators (`;`, `&&`, `||`, `|`, `\n`) and subshell
 * parens (`(`, `)`), preserving quotes and Windows backslashes while handling POSIX escapes.
 * @param {string} command
 * @returns {ShellNode[]}
 */
function tokenizeShell(command) {
  /** @type {ShellNode[]} */
  const nodes = []
  /** @type {string[]} */
  let tokens = []
  /** @type {Set<number>} */
  let redirectOutIndices = new Set()
  let current = ""
  let hasToken = false
  let nextIsRedirectOut = false
  /** @type {null | "'" | '"'} */
  let quote = null

  const flushToken = () => {
    if (!hasToken) return
    if (nextIsRedirectOut) {
      redirectOutIndices.add(tokens.length)
      nextIsRedirectOut = false
    }
    tokens.push(current)
    current = ""
    hasToken = false
  }

  const flushSegment = () => {
    flushToken()
    nextIsRedirectOut = false
    if (tokens.length > 0) {
      nodes.push({ type: "segment", tokens, redirectOutIndices })
      tokens = []
      redirectOutIndices = new Set()
    }
  }

  for (let i = 0; i < command.length; i++) {
    const ch = command[i]
    const next = command[i + 1]

    if (quote === "'") {
      if (ch === "'") quote = null
      else current += ch
      continue
    }

    if (quote === '"') {
      if (ch === '"') {
        quote = null
      } else if (ch === "\\" && next !== undefined && DOUBLE_QUOTE_ESCAPES.has(next)) {
        if (next !== "\n") current += next
        i++
      } else {
        current += ch
      }
      continue
    }

    // Unquoted state
    if (ch === "'" || ch === '"') {
      quote = ch
      hasToken = true
      continue
    }

    if (ch === "\\" && next !== undefined && UNQUOTED_ESCAPES.has(next)) {
      if (next !== "\n") {
        current += next
        hasToken = true
      }
      i++
      continue
    }

    if (ch === " " || ch === "\t" || ch === "\r") {
      flushToken()
      continue
    }

    if (ch === "\n" || ch === ";") {
      flushSegment()
      continue
    }

    if (ch === "|") {
      flushSegment()
      if (next === "|") i++
      continue
    }

    if (ch === "&") {
      if (next === "&") {
        flushSegment()
        i++
        continue
      }
      if (next === ">") {
        flushToken()
        nextIsRedirectOut = true
        i++
        if (command[i + 1] === ">") i++
        continue
      }
      flushSegment()
      continue
    }

    if (ch === "(") {
      flushSegment()
      nodes.push({ type: "push" })
      continue
    }

    if (ch === ")") {
      flushSegment()
      nodes.push({ type: "pop" })
      continue
    }

    if (ch === ">" || ch === "<") {
      // Handle fd-prefixed redirections like `2>` or `1>>` by discarding pure digit token just before `>`
      if (hasToken && /^\d+$/.test(current)) {
        current = ""
        hasToken = false
      } else {
        flushToken()
      }
      if (ch === ">") {
        if (next === ">" || next === "&") {
          i++
          if (next === "&") {
            // e.g. 2>&1 — skip target fd
            while (i + 1 < command.length && /\d/.test(command[i + 1])) i++
          } else {
            nextIsRedirectOut = true
          }
        } else {
          nextIsRedirectOut = true
        }
      } else {
        if (next === "<") i++
        nextIsRedirectOut = false
      }
      continue
    }

    current += ch
    hasToken = true
  }

  flushSegment()
  return nodes
}

/** @param {string} token */
function tokenBaseLower(token) {
  const normalized = token.split("\\").join("/")
  const slash = normalized.lastIndexOf("/")
  return (slash >= 0 ? normalized.slice(slash + 1) : normalized).toLowerCase()
}

/**
 * Whether `token` names a chochin executable or bundle (case-insensitive, supports `/` and `\`).
 * @param {string} token
 */
export function isChochinExecutable(token) {
  return /^chochin(\.(mjs|cjs|js|cmd|bat|exe))?$/.test(tokenBaseLower(token))
}

/**
 * Strips leading `VAR=val` env assignments from a segment and returns the index of the command token.
 * @param {string[]} tokens
 */
function commandStartIndex(tokens) {
  let i = 0
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) i++
  return i
}

/**
 * If the segment invokes chochin (`chochin`, `chochin.cmd`, `chochin.mjs`, `node <path>/chochin.mjs`,
 * `npx [--yes] chochin`, etc.), returns the index of its first argument; otherwise returns -1.
 * @param {string[]} tokens @param {number} start
 */
function chochinArgStart(tokens, start) {
  if (start >= tokens.length) return -1
  const cmd = tokens[start]
  if (isChochinExecutable(cmd)) return start + 1

  const base = tokenBaseLower(cmd)
  if (NODE_RUNNERS.has(base)) {
    let i = start + 1
    while (i < tokens.length && tokens[i].startsWith("-")) {
      // Skip value for node flags that take a separate argument
      if (["-r", "--require", "-e", "--eval", "-p", "--print", "--import", "--loader", "--conditions", "-C"].includes(tokens[i])) {
        i += 2
      } else {
        i++
      }
    }
    if (i < tokens.length && isChochinExecutable(tokens[i])) return i + 1
    return -1
  }

  if (PKG_RUNNERS.has(base)) {
    let i = start + 1
    while (i < tokens.length) {
      const tok = tokens[i]
      if (tok === "--") {
        i++
        break
      }
      if (tok.startsWith("-")) {
        if (["-p", "--package", "-c", "--call"].includes(tok)) i += 2
        else i++
        continue
      }
      if (PKG_RUNNER_SUBCMDS.has(tok.toLowerCase())) {
        i++
        continue
      }
      break
    }
    if (i < tokens.length && isChochinExecutable(tokens[i])) return i + 1
    return -1
  }

  return -1
}

/**
 * Extracts target directory and positional slugs from a chochin command's arguments.
 * Skips flags, `-C <dir>` (using it as the target directory), subcommand names, and non-slug commands like `search`.
 * @param {string[]} args @param {string} base
 * @returns {{ targetDir: string, slugs: string[] }}
 */
function extractChochinSlugs(args, base) {
  let targetDir = base
  let i = 0
  while (i < args.length) {
    const tok = args[i]
    if (tok === "-C" && i + 1 < args.length) {
      targetDir = resolve(targetDir, args[i + 1])
      i += 2
      continue
    }
    if (tok.startsWith("-")) {
      i++
      continue
    }
    break
  }

  const subcmd = args[i]
  if (!subcmd || !SLUG_SUBCOMMANDS.has(subcmd)) return { targetDir, slugs: [] }
  i++

  /** @type {string[]} */
  const slugs = []
  let afterDoubleDash = false
  for (; i < args.length; i++) {
    const tok = args[i]
    if (!afterDoubleDash) {
      if (tok === "--") {
        afterDoubleDash = true
        continue
      }
      if (tok === "-C" && i + 1 < args.length) {
        targetDir = resolve(targetDir, args[i + 1])
        i++
        continue
      }
      if (VALUE_FLAGS.has(tok)) {
        i++
        continue
      }
      if (tok.startsWith("-")) continue
    }
    if (SLUG_RE.test(tok)) slugs.push(tok)
  }

  return { targetDir, slugs }
}

/**
 * Parses a shell command to extract existing files referenced by non-chochin segments and known ADR slugs
 * referenced by slug-taking chochin invocations.
 * @param {string} command
 * @param {string} cwd
 * @param {{ findRoot?: (dir: string) => string | null }} [opts]
 * @returns {{ files: string[], knownSlugsByRoot: Map<string, string[]> }}
 */
export function parseShellCommand(command, cwd, opts = {}) {
  const findRoot = opts.findRoot ?? defaultFindRoot
  /** @type {string[]} */
  const files = []
  /** @type {Set<string>} */
  const seenFiles = new Set()
  /** @type {Map<string, Set<string>>} */
  const slugsByRoot = new Map()

  let base = cwd
  /** @type {string[]} */
  const baseStack = []

  for (const node of tokenizeShell(command)) {
    if (node.type === "push") {
      baseStack.push(base)
      continue
    }
    if (node.type === "pop") {
      if (baseStack.length > 0) base = /** @type {string} */ (baseStack.pop())
      continue
    }

    const { tokens, redirectOutIndices } = node
    const start = commandStartIndex(tokens)
    if (start >= tokens.length) continue

    const cmd = tokens[start]
    if (cmd === "cd") {
      // Find first non-flag directory argument; ignore `cd` alone, `cd -`, or `~` safely.
      let target = null
      for (let i = start + 1; i < tokens.length; i++) {
        const tok = tokens[i]
        if (tok === "--") {
          target = tokens[i + 1] ?? null
          break
        }
        if (tok === "-") {
          target = null
          break
        }
        if (tok.startsWith("-")) continue
        target = tok
        break
      }
      if (target && !target.startsWith("~")) {
        const abs = resolve(base, target)
        try {
          if (statSync(abs).isDirectory()) base = abs
        } catch {
          // Nonexistent or unreadable directory; keep current base.
        }
      }
      continue
    }

    const argStart = chochinArgStart(tokens, start)
    if (argStart !== -1) {
      // Self-briefing exclusion: never add any token from a chochin invocation segment to `files`.
      const { targetDir, slugs } = extractChochinSlugs(tokens.slice(argStart), base)
      if (slugs.length > 0) {
        const root = findRoot(targetDir)
        if (root) {
          const set = slugsByRoot.get(root) ?? new Set()
          slugs.forEach((s) => set.add(s))
          slugsByRoot.set(root, set)
        }
      }
      continue
    }

    for (let i = start + 1; i < tokens.length; i++) {
      if (redirectOutIndices.has(i)) continue
      const tok = tokens[i]
      if (!tok || tok.startsWith("-") || isChochinExecutable(tok)) continue
      const abs = resolve(base, tok)
      try {
        if (statSync(abs).isFile() && !seenFiles.has(abs)) {
          seenFiles.add(abs)
          files.push(abs)
        }
      } catch {
        // Nonexistent, disappearing, or unreadable file; continue parsing.
      }
    }
  }

  /** @type {Map<string, string[]>} */
  const knownSlugsByRoot = new Map()
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set])
  return { files, knownSlugsByRoot }
}

/**
 * Convenience wrapper returning only the existing files referenced by `command`.
 * @param {string} command @param {string} cwd @param {{ findRoot?: (dir: string) => string | null }} [opts]
 */
export function filesIn(command, cwd, opts = {}) {
  return parseShellCommand(command, cwd, opts).files
}

/**
 * Convenience wrapper returning only known ADR slugs per repo root from chochin invocations in `command`.
 * @param {string} command @param {string} cwd @param {{ findRoot?: (dir: string) => string | null }} [opts]
 */
export function slugsInChochinCommands(command, cwd, opts = {}) {
  return parseShellCommand(command, cwd, opts).knownSlugsByRoot
}
