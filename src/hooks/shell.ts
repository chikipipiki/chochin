// Quote-aware shell command parser extracting referenced repo files and known ADR slugs from chochin commands.
import { type Dirent, existsSync, readdirSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { findRoot as defaultFindRoot } from "../core/config.ts"
import { resolveFrom, toPosix } from "../core/paths.ts"
import { SLUG_RE } from "../vocab/stem.ts"
import { contentLineFiles } from "./grep.ts"

export interface ParsedShellCommand {
  files: string[]
  /**
   * Of `files`, those shown whole (`cat`, `bat`, `less`, `more` not piped on; `Get-Content` without a line count):
   * the only shell views that make a record file known. Every other read is partial.
   */
  wholeFiles: Set<string>
  /** Of `files`, those only a search (grep, rg, `git grep`) printed lines of: no other command in the line showed them. */
  searchFiles: Set<string>
  /**
   * Of `files`, those a command showed as its one file (`cat`, `head`, a `sed -n` line range; no pipe or output
   * redirect): Claude Code counts such a view as a read and loads the file's path-scoped rules itself.
   */
  viewedWhole: Set<string>
  knownSlugsByRoot: Map<string, string[]>
}

export interface ParseShellOptions {
  findRoot?: (dir: string) => string | null
  /**
   * The command's output (Claude Code's `tool_response.stdout`, or a failed call's `error` after its `Exit code N`
   * line; agy's `result`); `""` when it printed nothing, `undefined` when it is unknown. A search (grep, rg, `git grep`)
   * reads the files its lines name, or its one named file if it printed a line that is not an error; a git patch
   * command that names no file (`git diff`) the files its headers name. Output that is only shell errors counts as
   * nothing printed by any command in the line. Unknown output leaves a search the files it was given.
   */
  stdout?: string
  /** An unquoted `**\/` spans directories, as in zsh (the adapter knows the agent's shell). Default: false. */
  globstar?: boolean
}

/**
 * Subcommands after which the agent knows a record whole: `show` prints it, `new` writes it. `refs`, `set`,
 * `resolve`, `supersede` and `deprecate` take a slug without showing the record, so they mark nothing.
 */
const SLUG_SUBCOMMANDS = new Set(["show", "new"])
const VALUE_FLAGS = new Set(["-C", "--status", "--supersedes", "--tags", "--scope", "--exemplar", "--reason"])
const NODE_RUNNERS = new Set(["node", "node.exe"])
const PKG_RUNNERS = new Set(["npx", "npx.cmd", "pnpm", "pnpm.cmd", "yarn", "yarn.cmd", "bunx", "bunx.exe"])
const PKG_RUNNER_SUBCMDS = new Set(["exec", "dlx"])
const DOUBLE_QUOTE_ESCAPES = new Set(['"', "\\", "$", "`", "\n"])
// WHY: "\\" is intentionally omitted so unquoted Windows paths like `tools\chochin.mjs` keep their backslashes.
const UNQUOTED_ESCAPES = new Set([" ", "\t", "\n", "\r", ";", "|", "&", "(", ")", "'", '"', "<", ">", "$", "`"])

type ShellNode =
  /**
   * `quotedIndices`: tokens that held quotes, which the shell neither brace- nor glob-expands. `redirectsOut`: the
   * segment redirects an output stream (`>`, `>>`, `2>`, `2>&1`, `&>`).
   */
  | {
      type: "segment"
      tokens: string[]
      redirectOutIndices: Set<number>
      quotedIndices: Set<number>
      pipedOut: boolean
      redirectsOut: boolean
    }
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
  let quotedIndices = new Set<number>()
  let redirectsOut = false
  let current = ""
  let hasToken = false
  let tokenQuoted = false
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
      tokenQuoted = false
      return
    }
    if (nextIsRedirectOut) {
      redirectOutIndices.add(tokens.length)
      nextIsRedirectOut = false
    }
    if (tokenQuoted) quotedIndices.add(tokens.length)
    tokens.push(current)
    current = ""
    hasToken = false
    tokenQuoted = false
  }

  const flushSegment = (pipedOut = false): void => {
    flushToken()
    nextIsRedirectOut = false
    if (tokens.length > 0) {
      nodes.push({ type: "segment", tokens, redirectOutIndices, quotedIndices, pipedOut, redirectsOut })
      tokens = []
      redirectOutIndices = new Set()
      quotedIndices = new Set()
    }
    redirectsOut = false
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
      tokenQuoted = true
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
      // A pipe (`|`, `|&`) hands the output to the next command, so the agent may see only part of it; `||` does not.
      flushSegment(next !== "|")
      if (next === "|" || next === "&") i++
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
        redirectsOut = true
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
        redirectsOut = true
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

const ASSIGNMENT_RE = /^[A-Za-z_][A-Za-z0-9_]*=/
/** Wrappers that run the command after them, with their options that take the next word as a value. */
const WRAPPERS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["env", new Set(["-u", "--unset", "-C", "--chdir", "-S", "--split-string"])],
  [
    "sudo",
    new Set([
      "-u", "--user", "-g", "--group", "-p", "--prompt", "-C", "--close-from", "-D", "--chdir", "-r", "--role", "-t",
      "--type", "-U", "--other-user", "-T", "--command-timeout",
    ]),
  ],
  ["time", new Set(["-o", "--output", "-f", "--format"])],
  ["nice", new Set(["-n", "--adjustment"])],
  ["timeout", new Set(["-s", "--signal", "-k", "--kill-after"])],
  ["xargs", new Set(["-I", "-L", "-n", "-P", "-s", "-d", "-E", "-a", "--max-args", "--max-procs", "--delimiter", "--arg-file"])],
])

/** Reserved words and grouping that a command follows in the same segment: `then cat a`, `do head a`, `{ cat a; }`, `! grep`. */
const LEADING_KEYWORDS = new Set(["then", "do", "else", "elif", "if", "while", "until", "{", "!"])

/**
 * Index of the command word: after leading keywords (`then`, `do`, `else`, `{`, `!`, …), `VAR=value` words and any
 * wrappers (`env` with its `VAR=value` words, `sudo`, `time`, `nice`, `timeout N`, `xargs`) with their options.
 */
function commandStartIndex(tokens: readonly string[]): number {
  let i = 0
  for (;;) {
    while (i < tokens.length && (LEADING_KEYWORDS.has(tokens[i]) || ASSIGNMENT_RE.test(tokens[i]))) i++
    const valued = WRAPPERS.get(tokenBaseLower(tokens[i] ?? ""))
    if (!valued) return i
    const wrapper = tokenBaseLower(tokens[i])
    i++
    while (i < tokens.length) {
      const tok = tokens[i]
      if (tok === "--") {
        i++
        break
      }
      if (tok.startsWith("-") && tok !== "-") {
        i += valued.has(tok) ? 2 : 1
        continue
      }
      if (wrapper === "env" && ASSIGNMENT_RE.test(tok)) {
        i++
        continue
      }
      break
    }
    // `timeout` takes its duration before the command.
    if (wrapper === "timeout" && i < tokens.length) i++
  }
}

/** Index of a chochin invocation's first argument (`chochin`, `node …/chochin.mjs`, `npx chochin`), or -1. */
export function chochinArgStart(tokens: readonly string[], start: number): number {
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

/**
 * The repo directory (`-C`, resolved against `base`; null with no base and no absolute `-C`) and the slugs of a
 * `show`/`new` invocation's arguments.
 */
export function extractChochinSlugs(
  args: readonly string[],
  base: string | null,
): { targetDir: string | null; slugs: string[] } {
  let targetDir = base
  let i = 0
  while (i < args.length) {
    const tok = args[i]
    if (tok === "-C" && i + 1 < args.length) {
      targetDir = resolveFrom(targetDir, args[i + 1])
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
        targetDir = resolveFrom(targetDir, args[i + 1])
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
 * Commands that print a file's content, so their file arguments are reads. Every other command (runners, linters,
 * interpreters, build tools, listing and writing commands) is not a read, as in the PowerShell classifier.
 */
const CONTENT_COMMANDS = new Set([
  "cat", "head", "tail", "less", "more", "nl", "bat", "sed", "awk", "cut", "sort", "uniq", "diff", "jq", "xxd", "od",
  "strings", "tac", "column",
])
/** Git options that take the next token as their value (before the subcommand). */
const GIT_VALUE_OPTIONS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path"])
/** `git diff` / `git show` options that print names, counts, summaries or nothing instead of content. */
const GIT_NO_CONTENT = new Set([
  "--stat", "--numstat", "--shortstat", "--name-only", "--name-status", "--quiet", "--compact-summary", "--dirstat",
  "--summary",
])
const GIT_PATCH = new Set(["-p", "-u", "--patch"])
/** `grep` / `rg` long options that print names, counts or nothing instead of matching lines. */
const GREP_NO_CONTENT_LONG = new Set([
  "--files-with-matches",
  "--files-without-match",
  "--count",
  "--count-matches",
  "--quiet",
  "--silent",
])
/** `rg` long options that list files instead of matching lines. */
const RG_NO_CONTENT_LONG = new Set(["--files"])
/** `git grep` long options that print names instead of matching lines. */
const GIT_GREP_NO_CONTENT_LONG = new Set(["--name-only"])
const GREP_NO_CONTENT_SHORT = new Set(["l", "L", "c", "q"])
const RG_NO_CONTENT_SHORT = new Set(["l", "c", "q"])
/** Short flags that print matching lines without their paths: grep's and `git grep`'s `-h`, rg's `-I` (its `-h` is help). */
const GREP_NO_PATH_SHORT = new Set(["h"])
const RG_NO_PATH_SHORT = new Set(["I"])
/** Short options whose value may follow in the same token (so later letters are not flags). */
const GREP_VALUE_SHORT = new Set(["e", "f", "m", "A", "B", "C", "d", "D"])
const RG_VALUE_SHORT = new Set(["e", "f", "m", "A", "B", "C", "g", "t", "T", "E", "j", "M", "r"])

/** The git subcommand after global options, with its index, or null. */
function gitSubcommand(tokens: readonly string[], start: number): { name: string; index: number } | null {
  for (let i = start + 1; i < tokens.length; i++) {
    const tok = tokens[i]
    if (GIT_VALUE_OPTIONS.has(tok)) {
      i++
      continue
    }
    if (tok.startsWith("-")) continue
    return { name: tok, index: i }
  }
  return null
}

/** Whether a grep/rg/`git grep` call (its command word, or subcommand, at `start`) prints only names, counts or nothing. */
function grepPrintsNoContent(tokens: readonly string[], start: number, kind: GrepKind): boolean {
  const rg = kind === "rg"
  // WHY: rg's -L is --follow, not --files-without-match.
  const extraLong = rg ? RG_NO_CONTENT_LONG : kind === "git-grep" ? GIT_GREP_NO_CONTENT_LONG : null
  return grepHasFlag(
    tokens,
    start,
    kind,
    rg ? RG_NO_CONTENT_SHORT : GREP_NO_CONTENT_SHORT,
    (name) => GREP_NO_CONTENT_LONG.has(name) || (extraLong?.has(name) ?? false),
  )
}

/** Whether a grep/rg/`git grep` call prints its lines without their paths (`-h`, rg's `-I`, `--no-filename`). */
function grepOmitsPaths(tokens: readonly string[], start: number, kind: GrepKind): boolean {
  return grepHasFlag(tokens, start, kind, kind === "rg" ? RG_NO_PATH_SHORT : GREP_NO_PATH_SHORT, (name) => name === "--no-filename")
}

type GrepKind = "grep" | "rg" | "git-grep"

/** Whether a grep-style call's options, up to `--`, hold one of the short flags `short` or a long one `long` accepts. */
function grepHasFlag(
  tokens: readonly string[],
  start: number,
  kind: GrepKind,
  short: ReadonlySet<string>,
  long: (name: string) => boolean,
): boolean {
  const valueShort = kind === "rg" ? RG_VALUE_SHORT : GREP_VALUE_SHORT
  for (let i = start + 1; i < tokens.length; i++) {
    const tok = tokens[i]
    if (tok === "--") break
    if (tok.startsWith("--")) {
      if (long(tok.split("=")[0])) return true
      continue
    }
    if (!tok.startsWith("-") || tok === "-") continue
    const flags = tok.slice(1)
    for (let c = 0; c < flags.length; c++) {
      if (short.has(flags[c])) return true
      if (valueShort.has(flags[c])) {
        if (c === flags.length - 1) i++
        break
      }
    }
  }
  return false
}

/**
 * Whether a command segment shows file content, so its existing file arguments count as reads: only the
 * {@link CONTENT_COMMANDS}, `grep`/`rg` printing lines, and git (`git` or `git.exe`) for the subcommands that print
 * content: `diff`/`show` unless they print only names, stats or summaries, `log` with a patch, `blame`, `grep`
 * printing lines, and `cat-file -p`. Anything else (`npx vitest`, `node`, `make`, `ls`) is not a read.
 */
export function showsContent(tokens: readonly string[], start: number): boolean {
  const cmd = tokenBaseLower(tokens[start] ?? "").replace(/\.exe$/, "")
  if (CONTENT_COMMANDS.has(cmd)) return true
  if (cmd === "git") {
    const sub = gitSubcommand(tokens, start)
    if (!sub) return false
    const subArgs = tokens.slice(sub.index + 1)
    const end = subArgs.indexOf("--")
    const opts = end === -1 ? subArgs : subArgs.slice(0, end)
    const patch = opts.some((t) => GIT_PATCH.has(t))
    switch (sub.name) {
      case "diff":
      case "show":
        return (
          patch ||
          !opts.some(
            (t) => GIT_NO_CONTENT.has(t.split("=")[0]) || (sub.name === "show" && (t === "-s" || t === "--no-patch")),
          )
        )
      case "log":
        return patch
      case "blame":
        return true
      case "grep":
        return !grepPrintsNoContent(tokens, sub.index, "git-grep")
      case "cat-file":
        return opts.includes("-p")
      default:
        return false
    }
  }
  if (cmd === "grep" || cmd === "egrep" || cmd === "fgrep") return !grepPrintsNoContent(tokens, start, "grep")
  if (cmd === "rg") return !grepPrintsNoContent(tokens, start, "rg")
  return false
}

/** Commands that print a whole file: a record file they show (not piped on) counts as read in full. */
const WHOLE_COMMANDS = new Set(["cat", "bat", "less", "more"])
/** Commands whose view of one file Claude Code counts as a read of it (`sed` only as `sed -n` with a line range). */
const VIEW_COMMANDS = new Set(["cat", "head", "sed"])
/** Most paths one word expands to, and most output lines and files taken from a command's output. */
const MAX_EXPANSIONS = 200
const MAX_OUTPUT_LINES = 20000
const MAX_OUTPUT_FILES = 50
const GLOB_CHARS = /[*?[]/

/**
 * A line the shell printed because it could not run a command: zsh's `(eval):1: no matches found: *.cs` (it runs
 * nothing of that command then), bash's `bash: line 1: x: command not found`, a parse or syntax error.
 */
const SHELL_ERROR_LINE =
  /^(?:\(eval\)|-?(?:ba|z|da|k)?sh):.*?(?:no matches found|command not found|no such file or directory|syntax error|parse error)/i
/** A line a command printed about a file it could not read: `grep: x.ts: No such file or directory`. */
const FILE_ERROR_LINE = /^[^\s:]+: .*?: (?:no such file or directory|permission denied|is a directory|not a directory)/i

function outputLines(output: string): string[] {
  return output.split(/\r?\n/, MAX_OUTPUT_LINES).filter((line) => line.trim().length > 0)
}

/** Whether a command printed lines and every one is a shell error: the shell ran nothing that printed. */
export function onlyShellErrors(output: string): boolean {
  const lines = outputLines(output)
  return lines.length > 0 && lines.every((line) => SHELL_ERROR_LINE.test(line))
}

/** Whether a command printed a line that is neither a shell error nor a command's error about a file. */
function printedOutput(output: string): boolean {
  return outputLines(output).some((line) => !SHELL_ERROR_LINE.test(line) && !FILE_ERROR_LINE.test(line))
}

/** Whether a `sed` call only prints (`-n`, `--quiet`, `--silent`) and edits nothing in place (`-i`, `--in-place`). */
function sedPrintsOnly(tokens: readonly string[], start: number): boolean {
  const opts = tokens.slice(start + 1).filter((t) => t.startsWith("-"))
  const quiet = opts.some((t) => t === "--quiet" || t === "--silent" || /^-[a-zA-Z]*n[a-zA-Z]*$/.test(t))
  const inPlace = opts.some((t) => t.startsWith("--in-place") || /^-[a-zA-Z]*i/.test(t))
  return quiet && !inPlace
}

/** A `sed` script that prints a line range: `5p`, `1,20p`, `5,$p`. */
const SED_LINE_RANGE = /^\s*\d+\s*(?:,\s*(?:\d+|\$)\s*)?p\s*$/

/** Whether every script a `sed` call runs prints a line range (`-n` itself is `sedPrintsOnly`'s). */
function sedPrintsLineRange(tokens: readonly string[], start: number): boolean {
  const scripts: string[] = []
  let operandScript: string | null = null
  for (let i = start + 1; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === "-f" || t.startsWith("--file") || /^-[a-zA-Z]*f/.test(t)) return false
    if (t === "--expression" || /^-[a-zA-Z]*e$/.test(t)) scripts.push(tokens[++i] ?? "")
    else if (t.startsWith("--expression=")) scripts.push(t.slice("--expression=".length))
    else if (!t.startsWith("-") && operandScript === null) operandScript = t
  }
  if (scripts.length === 0 && operandScript !== null) scripts.push(operandScript)
  return scripts.length > 0 && scripts.every((s) => SED_LINE_RANGE.test(s))
}

/** Whether a `bat` call prints only some lines (`-r`, `--line-range`). */
function batRange(tokens: readonly string[], start: number): boolean {
  return tokens.slice(start + 1).some((t) => t === "-r" || /^-r\d/.test(t) || t.split("=")[0] === "--line-range")
}

/** Brace expansion of a word as the shell does it: `src/{a,b}.ts` gives `src/a.ts` and `src/b.ts` (lists, not `{1..3}`). */
export function expandBraces(word: string): string[] {
  const out: string[] = []
  const walk = (w: string): void => {
    if (out.length >= MAX_EXPANSIONS) return
    for (let open = w.indexOf("{"); open !== -1; open = w.indexOf("{", open + 1)) {
      let depth = 0
      let close = -1
      const commas: number[] = []
      for (let i = open; i < w.length; i++) {
        if (w[i] === "{") depth++
        else if (w[i] === "}" && --depth === 0) {
          close = i
          break
        } else if (w[i] === "," && depth === 1) commas.push(i)
      }
      if (close === -1) break
      if (commas.length === 0) continue
      const pre = w.slice(0, open)
      const post = w.slice(close + 1)
      let from = open + 1
      for (const at of [...commas, close]) {
        walk(pre + w.slice(from, at) + post)
        from = at + 1
      }
      return
    }
    out.push(w)
  }
  walk(word)
  return out
}

function globPartRegExp(part: string): RegExp | null {
  let re = "^"
  for (let i = 0; i < part.length; i++) {
    const ch = part[i]
    if (ch === "*") re += ".*"
    else if (ch === "?") re += "."
    else if (ch === "[") {
      const close = part.indexOf("]", part[i + 1] === "]" || part[i + 1] === "!" ? i + 2 : i + 1)
      if (close === -1) {
        re += "\\["
        continue
      }
      const cls = part.slice(i + 1, close)
      re += `[${cls.startsWith("!") ? `^${cls.slice(1)}` : cls}]`
      i = close
    } else re += ch.replace(/[.+^${}()|\\\]]/g, "\\$&")
  }
  try {
    return new RegExp(`${re}$`)
  } catch {
    return null
  }
}

/** Most directories a zsh `**` segment walks before it stops. */
const MAX_GLOBSTAR_DIRS = 2000

/** `dir` and every directory below it, breadth first (no hidden ones and no symlinks, as zsh's `**\/`). */
function dirsBelow(dir: string): string[] {
  const out = [dir]
  for (let k = 0; k < out.length && out.length < MAX_GLOBSTAR_DIRS; k++) {
    let entries: Dirent[]
    try {
      entries = readdirSync(out[k], { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      if (out.length >= MAX_GLOBSTAR_DIRS) break
      if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "node_modules") continue
      out.push(join(out[k], entry.name))
    }
  }
  return out
}

export interface ExpandGlobOptions {
  /** A `**` segment before another matches zero or more directories (zsh); otherwise it is `*` (bash without globstar). */
  globstar?: boolean
}

/**
 * Absolute paths a word names after the shell's pathname expansion (`*`, `?`, `[…]`, per path segment; names starting
 * with `.` only for a pattern that does; `**\/` as zero or more directories with `globstar`), relative to `base`. A word
 * without a glob character is itself; a pattern that matches nothing is passed as written, as bash does (`take` keeps
 * it only if it names a file: `app/[id]/page.tsx`).
 */
export function expandGlob(word: string, base: string, opts: ExpandGlobOptions = {}): string[] {
  const literal = [resolve(base, word)]
  if (!GLOB_CHARS.test(word)) return literal
  const parts = word.split("/")
  const absolute = isAbsolute(word)
  let paths = [absolute ? `${parts[0]}/` : base]
  for (let k = absolute ? 1 : 0; k < parts.length; k++) {
    const part = parts[k]
    if (part === "" || part === ".") continue
    const next: string[] = []
    if (!GLOB_CHARS.test(part)) {
      for (const p of paths) next.push(join(p, part))
    } else if (opts.globstar && part === "**" && k < parts.length - 1) {
      const dirs = new Set<string>()
      for (const p of paths) {
        for (const d of dirsBelow(p)) {
          if (dirs.size >= MAX_GLOBSTAR_DIRS) break
          dirs.add(d)
        }
      }
      next.push(...dirs)
    } else {
      const re = globPartRegExp(part)
      if (!re) return literal
      for (const p of paths) {
        let names: string[]
        try {
          names = readdirSync(p).sort()
        } catch {
          continue
        }
        for (const name of names) {
          if (next.length >= MAX_EXPANSIONS) break
          if (name.startsWith(".") && !part.startsWith(".")) continue
          if (re.test(name)) next.push(join(p, name))
        }
      }
    }
    paths = next
    if (paths.length === 0) return literal
  }
  return paths
}

/** The worktree root above `dir` (the nearest directory holding `.git`), or null. */
function gitTop(dir: string): string | null {
  for (let d = dir; ; d = dirname(d)) {
    if (existsSync(join(d, ".git"))) return d
    if (dirname(d) === d) return null
  }
}

/**
 * The path in a `git show` / `git cat-file` object name `<rev>:<path>` (`HEAD:src/a.ts`, `:0:src/a.ts`), or null for a
 * word that names no path (`HEAD`, `HEAD:`, `:/message`, a Windows drive path).
 */
function revPath(word: string): string | null {
  if (/^[A-Za-z]:[\\/]/.test(word)) return null
  const rest = /^:[0-3]:/.test(word) ? word.slice(3) : word.includes(":") ? word.slice(word.indexOf(":") + 1) : null
  if (rest === null || rest === "" || rest.startsWith("/")) return null
  return rest
}

function isFilePath(abs: string): boolean {
  try {
    return statSync(abs).isFile()
  } catch {
    return false
  }
}

/**
 * Files a git patch printed (`+++ b/<path>` headers, or `+++ <path>` without prefixes; `/dev/null` for a deletion is
 * none), resolved against the worktree root `top`, then `base` (`--relative`).
 */
export function diffHeaderFiles(output: string, top: string, base: string): string[] {
  const files = new Set<string>()
  for (const line of output.split(/\r?\n/, MAX_OUTPUT_LINES)) {
    if (files.size >= MAX_OUTPUT_FILES) break
    if (!line.startsWith("+++ ")) continue
    let path = line.slice(4).replace(/\t+$/, "")
    if (path.startsWith('"') && path.endsWith('"') && path.length > 1) path = path.slice(1, -1).replace(/\\(.)/g, "$1")
    if (path === "/dev/null") continue
    const names = path.startsWith("b/") ? [path.slice(2), path] : [path]
    const hit = names.flatMap((n) => [resolve(top, n), resolve(base, n)]).find(isFilePath)
    if (hit) files.add(hit)
  }
  return [...files]
}

/** Which grep-style option set a `lines` command takes. */
function grepKind(word: string, gitSub: string | null): GrepKind {
  return gitSub !== null ? "git-grep" : word === "rg" ? "rg" : "grep"
}

/** What a command's output names the files of: grep-style lines, git patch headers, or nothing. */
function outputKind(cmd: string, gitSub: string | null): "lines" | "patch" | null {
  if (gitSub !== null) {
    if (gitSub === "grep") return "lines"
    return gitSub === "diff" || gitSub === "show" || gitSub === "log" ? "patch" : null
  }
  return cmd === "grep" || cmd === "egrep" || cmd === "fgrep" || cmd === "rg" ? "lines" : null
}

/**
 * Parses a shell command to extract existing files referenced by non-chochin segments and known ADR slugs
 * referenced by slug-taking chochin invocations.
 */
/** `cwd` null: the harness gave no base directory, so only absolute paths name files until a `cd` to one. */
export function parseShellCommand(
  command: string,
  cwd: string | null,
  opts: ParseShellOptions = {},
): ParsedShellCommand {
  const findRoot = opts.findRoot ?? defaultFindRoot
  const globstar = opts.globstar ?? false
  const files: string[] = []
  const seenFiles = new Set<string>()
  const wholeFiles = new Set<string>()
  const searched = new Set<string>()
  const shownOtherwise = new Set<string>()
  const viewedWhole = new Set<string>()
  const slugsByRoot = new Map<string, Set<string>>()
  // CHOCHIN briefed-in-proportion-across-harnesses: output that is only shell errors (an unmatched zsh glob aborts that
  // command) is nothing printed, so the command read nothing and showed nothing whole.
  if (opts.stdout !== undefined && onlyShellErrors(opts.stdout)) {
    return { files, wholeFiles, searchFiles: searched, viewedWhole, knownSlugsByRoot: new Map() }
  }
  const addFile = (abs: string): void => {
    if (seenFiles.has(abs)) return
    seenFiles.add(abs)
    files.push(abs)
  }

  let base: string | null = cwd
  const baseStack: Array<string | null> = []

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

    const { tokens, redirectOutIndices, quotedIndices } = node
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
      const abs = target && !target.startsWith("~") ? resolveFrom(base, target) : null
      if (abs) {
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
      if (slugs.length > 0 && targetDir) {
        const root = findRoot(targetDir)
        if (root) {
          const set = slugsByRoot.get(root) ?? new Set<string>()
          slugs.forEach((s) => set.add(s))
          slugsByRoot.set(root, set)
        }
      }
      continue
    }

    if (!showsContent(tokens, start)) continue

    const word = tokenBaseLower(cmd).replace(/\.exe$/, "")
    // git's paths are relative to its `-C` directories, and its arguments start after the subcommand.
    let argBase: string | null = base
    let argFrom = start + 1
    let gitSub: string | null = null
    if (word === "git") {
      const sub = gitSubcommand(tokens, start)
      if (!sub) continue
      for (let i = start + 1; i < sub.index; i++) {
        if (tokens[i] === "-C" && i + 1 < sub.index) argBase = resolveFrom(argBase, tokens[++i])
        else if (GIT_VALUE_OPTIONS.has(tokens[i])) i++
      }
      argFrom = sub.index + 1
      gitSub = sub.name
    }
    const whole = !node.pipedOut && WHOLE_COMMANDS.has(word) && !(word === "bat" && batRange(tokens, start))

    const kind = outputKind(word, gitSub)
    // The files a word names, in order: added below once it is known whether the output names them instead.
    const operands: string[] = []
    const seenOperands = new Set<string>()
    let sawDir = false
    const take = (abs: string): void => {
      let isFile = false
      try {
        const st = statSync(abs)
        isFile = st.isFile()
        if (st.isDirectory()) sawDir = true
      } catch {
        // Not a path.
      }
      if (!isFile || seenOperands.has(abs)) return
      seenOperands.add(abs)
      operands.push(abs)
    }
    for (let i = argFrom; i < tokens.length; i++) {
      if (redirectOutIndices.has(i)) continue
      const tok = tokens[i]
      if (!tok || tok.startsWith("-") || isChochinExecutable(tok)) continue
      if (argBase === null) {
        // No base directory: only an absolute word names a file (its glob and braces still expand).
        if (quotedIndices.has(i)) {
          if (isAbsolute(tok)) take(resolve(tok))
        } else {
          for (const one of expandBraces(tok)) if (isAbsolute(one)) for (const abs of expandGlob(one, one, { globstar })) take(abs)
        }
        continue
      }
      const inRev = gitSub === "show" || gitSub === "cat-file" ? revPath(tok) : null
      if (inRev !== null && !existsSync(resolve(argBase, tok))) {
        // `HEAD:src/a.ts` is relative to the worktree root, `HEAD:./a.ts` to the directory git runs in.
        const relToDir = inRev.startsWith("./") || inRev.startsWith("../")
        take(resolve(relToDir ? argBase : (gitTop(argBase) ?? argBase), inRev))
        continue
      }
      // The hook sees the command before the shell expands braces and globs; a quoted word (`-- '*.ts'`, a filter
      // for the command itself) is passed as written.
      if (quotedIndices.has(i)) take(resolve(argBase, tok))
      else for (const one of expandBraces(tok)) for (const abs of expandGlob(one, argBase, { globstar })) take(abs)
    }

    const out = opts.stdout
    if (kind === "lines" && out !== undefined) {
      // CHOCHIN briefed-in-proportion-across-harnesses: a search reads the files its known output names, not its arguments.
      // An error alone (`grep: x.ts: No such file or directory`) prints none of the file.
      const printed = printedOutput(out)
      const pathless =
        !sawDir && operands.length > 1 && grepOmitsPaths(tokens, gitSub === null ? start : argFrom - 1, grepKind(word, gitSub))
      const addSearched = (abs: string): void => {
        addFile(abs)
        searched.add(abs)
      }
      if ((!sawDir && operands.length === 1) || pathless) {
        // `-h` / `--no-filename` prints lines without paths: any line printed counts every file given.
        if (printed) operands.forEach(addSearched)
      } else {
        const only = sawDir || operands.length === 0 ? undefined : new Set(operands)
        contentLineFiles(out, argBase === null ? [] : [argBase], [], only).forEach(addSearched)
      }
      continue
    }
    // CHOCHIN briefed-in-proportion-across-harnesses: Claude Code loads a rule only for a one-file view with no pipe or
    // redirect (and `sed -n` only with a line range); only output redirects are checked, any other view gets the pointer.
    const viewed =
      operands.length === 1 &&
      !sawDir &&
      !node.pipedOut &&
      !node.redirectsOut &&
      VIEW_COMMANDS.has(word) &&
      (word !== "sed" || (sedPrintsOnly(tokens, start) && sedPrintsLineRange(tokens, start)))
    for (const abs of operands) {
      addFile(abs)
      // A search whose output is unknown keeps its arguments, still as a search's.
      if (kind === "lines") searched.add(abs)
      else shownOtherwise.add(abs)
      if (whole) wholeFiles.add(abs)
      if (viewed) viewedWhole.add(abs)
    }
    // A patch of the whole tree (`git diff`, `git show HEAD`) names its files only in what it printed.
    if (kind === "patch" && out && argBase !== null && (operands.length === 0 || sawDir)) {
      for (const abs of diffHeaderFiles(out, gitTop(argBase) ?? argBase, argBase)) {
        addFile(abs)
        shownOtherwise.add(abs)
      }
    }
  }

  const knownSlugsByRoot = new Map<string, string[]>()
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set])
  const searchFiles = new Set([...searched].filter((abs) => !shownOtherwise.has(abs)))
  return { files, wholeFiles, searchFiles, viewedWhole, knownSlugsByRoot }
}
