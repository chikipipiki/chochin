// Quote-aware shell command parser extracting referenced repo files and known ADR slugs from chochin commands.
import { statSync } from "node:fs"
import { resolve } from "node:path"
import { findRoot as defaultFindRoot } from "../core/config.ts"
import { toPosix } from "../core/paths.ts"
import { SLUG_RE } from "../vocab/stem.ts"

export interface ParsedShellCommand {
  files: string[]
  knownSlugsByRoot: Map<string, string[]>
}

export interface ParseShellOptions {
  findRoot?: (dir: string) => string | null
}

const SLUG_SUBCOMMANDS = new Set(["show", "set", "resolve", "supersede", "deprecate", "refs", "new"])
const VALUE_FLAGS = new Set(["-C", "--status", "--supersedes", "--tags", "--scope", "--exemplar", "--reason"])
const NODE_RUNNERS = new Set(["node", "node.exe"])
const PKG_RUNNERS = new Set(["npx", "npx.cmd", "pnpm", "pnpm.cmd", "yarn", "yarn.cmd", "bunx", "bunx.exe"])
const PKG_RUNNER_SUBCMDS = new Set(["exec", "dlx"])
const DOUBLE_QUOTE_ESCAPES = new Set(['"', "\\", "$", "`", "\n"])
// WHY: "\\" is intentionally omitted so unquoted Windows paths like `tools\chochin.mjs` keep their backslashes.
const UNQUOTED_ESCAPES = new Set([" ", "\t", "\n", "\r", ";", "|", "&", "(", ")", "'", '"', "<", ">", "$", "`"])

type ShellNode =
  | { type: "segment"; tokens: string[]; redirectOutIndices: Set<number> }
  | { type: "push" }
  | { type: "pop" }

/**
 * Splits a shell command into segments on unquoted separators (`;`, `&&`, `||`, `|`, `\n`) and subshell
 * parens (`(`, `)`), skipping heredoc bodies (`<<EOF ... EOF`) so heredoc contents aren't treated as file reads.
 */
function tokenizeShell(command: string): ShellNode[] {
  const nodes: ShellNode[] = []
  let tokens: string[] = []
  let redirectOutIndices = new Set<number>()
  let current = ""
  let hasToken = false
  let nextIsRedirectOut = false
  let quote: null | "'" | '"' = null
  const pendingHeredocs: Array<{ delim: string; stripTabs: boolean }> = []
  let readingHeredocDelim = false
  let heredocStripTabs = false

  const flushToken = (): void => {
    if (!hasToken) return
    if (readingHeredocDelim) {
      pendingHeredocs.push({ delim: current, stripTabs: heredocStripTabs })
      readingHeredocDelim = false
      heredocStripTabs = false
      current = ""
      hasToken = false
      return
    }
    if (nextIsRedirectOut) {
      redirectOutIndices.add(tokens.length)
      nextIsRedirectOut = false
    }
    tokens.push(current)
    current = ""
    hasToken = false
  }

  const flushSegment = (): void => {
    flushToken()
    nextIsRedirectOut = false
    if (tokens.length > 0) {
      nodes.push({ type: "segment", tokens, redirectOutIndices })
      tokens = []
      redirectOutIndices = new Set()
    }
  }

  /** Consumes heredoc body lines starting right after `\n` at `pos`, returning the new index. */
  const consumeHeredocs = (pos: number): number => {
    let idx = pos
    while (pendingHeredocs.length > 0 && idx < command.length) {
      const nextHeredoc = pendingHeredocs.shift()
      if (!nextHeredoc) break
      const { delim, stripTabs } = nextHeredoc
      while (idx < command.length) {
        const nl = command.indexOf("\n", idx)
        const lineEnd = nl === -1 ? command.length : nl
        const rawLine = command.slice(idx, lineEnd).replace(/\r$/, "")
        const candidate = stripTabs ? rawLine.replace(/^\t+/, "") : rawLine
        idx = nl === -1 ? command.length : nl + 1
        if (candidate === delim) break
      }
    }
    return idx - 1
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

    if (!hasToken && ch === "#") {
      while (i + 1 < command.length && command[i + 1] !== "\n") i++
      continue
    }

    if (ch === "\n") {
      flushSegment()
      if (pendingHeredocs.length > 0) {
        i = consumeHeredocs(i + 1)
      }
      continue
    }

    if (ch === ";") {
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
            while (i + 1 < command.length && /\d/.test(command[i + 1])) i++
          } else {
            nextIsRedirectOut = true
          }
        } else {
          nextIsRedirectOut = true
        }
      } else {
        nextIsRedirectOut = false
        if (next === "<") {
          i++
          if (command[i + 1] === "<") {
            // `<<<` here-string, not a heredoc
            i++
          } else {
            heredocStripTabs = command[i + 1] === "-"
            if (heredocStripTabs) i++
            readingHeredocDelim = true
          }
        }
      }
      continue
    }

    current += ch
    hasToken = true
  }

  flushSegment()
  return nodes
}

function tokenBaseLower(token: string): string {
  const normalized = toPosix(token)
  const slash = normalized.lastIndexOf("/")
  return (slash >= 0 ? normalized.slice(slash + 1) : normalized).toLowerCase()
}

/** Whether `token` names a chochin executable or bundle. */
export function isChochinExecutable(token: string): boolean {
  return /^chochin(\.(mjs|cjs|js|cmd|bat|exe))?$/.test(tokenBaseLower(token))
}

function commandStartIndex(tokens: readonly string[]): number {
  let i = 0
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) i++
  return i
}

function chochinArgStart(tokens: readonly string[], start: number): number {
  if (start >= tokens.length) return -1
  const cmd = tokens[start]
  if (isChochinExecutable(cmd)) return start + 1

  const base = tokenBaseLower(cmd)
  if (NODE_RUNNERS.has(base)) {
    let i = start + 1
    while (i < tokens.length && tokens[i].startsWith("-")) {
      if (
        ["-r", "--require", "-e", "--eval", "-p", "--print", "--import", "--loader", "--conditions", "-C"].includes(
          tokens[i],
        )
      ) {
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

function extractChochinSlugs(args: readonly string[], base: string): { targetDir: string; slugs: string[] } {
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

  const slugs: string[] = []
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
 */
export function parseShellCommand(command: string, cwd: string, opts: ParseShellOptions = {}): ParsedShellCommand {
  const findRoot = opts.findRoot ?? defaultFindRoot
  const files: string[] = []
  const seenFiles = new Set<string>()
  const slugsByRoot = new Map<string, Set<string>>()

  let base = cwd
  const baseStack: string[] = []

  for (const node of tokenizeShell(command)) {
    if (node.type === "push") {
      baseStack.push(base)
      continue
    }
    if (node.type === "pop") {
      const popped = baseStack.pop()
      if (popped !== undefined) base = popped
      continue
    }

    const { tokens, redirectOutIndices } = node
    const start = commandStartIndex(tokens)
    if (start >= tokens.length) continue

    const cmd = tokens[start]
    if (cmd === "cd") {
      let target: string | null = null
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
          // Ignore non-existent cd targets.
        }
      }
      continue
    }

    const argStart = chochinArgStart(tokens, start)
    if (argStart !== -1) {
      const { targetDir, slugs } = extractChochinSlugs(tokens.slice(argStart), base)
      if (slugs.length > 0) {
        const root = findRoot(targetDir)
        if (root) {
          const set = slugsByRoot.get(root) ?? new Set<string>()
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
        // Ignore non-file tokens.
      }
    }
  }

  const knownSlugsByRoot = new Map<string, string[]>()
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set])
  return { files, knownSlugsByRoot }
}
