// Files a PowerShell command shows the content of: a small classifier, not a PowerShell parser.
import { statSync } from "node:fs"
import { resolveFrom } from "../core/paths.ts"
import { findRoot as defaultFindRoot } from "../core/config.ts"
import type { ParsedShellCommand, ParseShellOptions } from "./shell.ts"
import { chochinArgStart, extractChochinSlugs, showsContent } from "./shell.ts"

/** `Get-Content` and its aliases print a file. */
const GET_CONTENT = new Set(["get-content", "gc", "cat", "type"])
const SELECT_STRING = new Set(["select-string", "sls"])
const SET_LOCATION = new Set(["set-location", "sl", "cd", "chdir"])
/** `Get-Content` parameters that print only some lines, so the file is not shown whole. */
const GET_CONTENT_PART = new Set(["-totalcount", "-head", "-first", "-tail", "-last"])
/** Switches that make `Select-String` print a boolean instead of the matching lines. */
const SELECT_QUIET = new Set(["-quiet", "-q"])

/**
 * Splits on unquoted `;`, `|`, `&&`, `||` and newlines into whitespace-separated tokens, unquoting `'…'` and `"…"`;
 * `pipedOut` marks a segment whose output a `|` hands to the next.
 */
function segments(command: string): Array<{ tokens: string[]; pipedOut: boolean }> {
  const out: Array<{ tokens: string[]; pipedOut: boolean }> = []
  let tokens: string[] = []
  let current = ""
  let hasToken = false
  let quote: null | "'" | '"' = null
  const flushToken = (): void => {
    if (hasToken) tokens.push(current)
    current = ""
    hasToken = false
  }
  const flushSegment = (pipedOut = false): void => {
    flushToken()
    if (tokens.length > 0) out.push({ tokens, pipedOut })
    tokens = []
  }
  for (let i = 0; i < command.length; i++) {
    const ch = command[i]
    if (quote === "'") {
      if (ch === "'" && command[i + 1] === "'") {
        current += "'"
        i++
      } else if (ch === "'") quote = null
      else current += ch
      continue
    }
    if (quote === '"') {
      if (ch === "`" && i + 1 < command.length) {
        current += command[++i]
      } else if (ch === '"') quote = null
      else current += ch
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      hasToken = true
    } else if (ch === ";" || ch === "|" || ch === "\n" || ch === "\r" || (ch === "&" && command[i + 1] === "&")) {
      const piped = ch === "|" && command[i + 1] !== "|"
      if (ch === "&" || (ch === "|" && command[i + 1] === "|")) i++
      flushSegment(piped)
    } else if (ch === " " || ch === "\t") {
      flushToken()
    } else {
      current += ch
      hasToken = true
    }
  }
  flushSegment()
  return out
}

/** Whether a segment shows file content: `Get-Content`, `Select-String` (not `-Quiet`), or git (`git.exe`) as in POSIX shells. */
function showsPowerShellContent(tokens: readonly string[]): boolean {
  const cmd = tokens[0].toLowerCase().replace(/\.exe$/, "")
  if (GET_CONTENT.has(cmd)) return true
  if (SELECT_STRING.has(cmd)) return !tokens.some((t) => SELECT_QUIET.has(t.toLowerCase().split(":")[0]))
  if (cmd === "git") return showsContent(tokens, 0)
  return false
}

/**
 * Existing files a PowerShell command shows the content of. Only `Get-Content` (`gc`, `cat`, `type`),
 * `Select-String` printing lines, and git's content subcommands (`diff`, `show`, `blame`, … as in POSIX shells) count;
 * every other command is not a read. Any word (or `-Param:value`, or comma-separated list item) naming an existing file is taken.
 * A chochin `show`/`new` (`chochin`, `node …/chochin.mjs`, `npx chochin`, after the `&` call operator) makes its slugs
 * known, by the repo its `-C` (or the current directory) is in, as in POSIX shells.
 */
export function parsePowerShellCommand(
  command: string,
  cwd: string | null,
  opts: Pick<ParseShellOptions, "findRoot"> = {},
): ParsedShellCommand {
  const findRoot = opts.findRoot ?? defaultFindRoot
  const files: string[] = []
  const seenFiles = new Set<string>()
  const wholeFiles = new Set<string>()
  const slugsByRoot = new Map<string, Set<string>>()
  let base: string | null = cwd
  for (const segment of segments(command)) {
    const { pipedOut } = segment
    // `& node …` runs a command named by its next word.
    const tokens = segment.tokens[0] === "&" ? segment.tokens.slice(1) : segment.tokens
    if (tokens.length === 0) continue
    const cmd = tokens[0].toLowerCase()
    const argStart = chochinArgStart(tokens, 0)
    if (argStart !== -1) {
      const { targetDir, slugs } = extractChochinSlugs(tokens.slice(argStart), base)
      const root = slugs.length > 0 && targetDir ? findRoot(targetDir) : null
      if (root) {
        const set = slugsByRoot.get(root) ?? new Set<string>()
        slugs.forEach((s) => set.add(s))
        slugsByRoot.set(root, set)
      }
      continue
    }
    if (SET_LOCATION.has(cmd)) {
      const target = tokens.slice(1).find((t) => !t.startsWith("-"))
      const abs = target && !target.startsWith("~") ? resolveFrom(base, target) : null
      if (abs) {
        try {
          if (statSync(abs).isDirectory()) base = abs
        } catch {
          // Ignore non-existent targets.
        }
      }
      continue
    }
    if (!showsPowerShellContent(tokens)) continue
    // `Get-Content` shows a file whole unless it counts lines or hands them to a next command (`| Select-Object -First 3`).
    const whole =
      GET_CONTENT.has(cmd) &&
      !pipedOut &&
      !tokens.some((t) => GET_CONTENT_PART.has(t.toLowerCase().split(":")[0]))
    for (let i = 1; i < tokens.length; i++) {
      const tok = tokens[i]
      // A redirection's target is written, not read: `> out.txt`, `2>>log`, `>out.txt`.
      if (/^\d?>>?$/.test(tok)) {
        i++
        continue
      }
      if (/^\d?>/.test(tok)) continue
      const value = tok.startsWith("-") ? (tok.includes(":") ? tok.slice(tok.indexOf(":") + 1) : "") : tok
      for (const word of value.split(",")) {
        if (!word || word.includes("$")) continue
        const abs = resolveFrom(base, word)
        if (!abs) continue
        try {
          if (!statSync(abs).isFile()) continue
          if (whole) wholeFiles.add(abs)
          if (!seenFiles.has(abs)) {
            seenFiles.add(abs)
            files.push(abs)
          }
        } catch {
          // Not a file.
        }
      }
    }
  }
  const knownSlugsByRoot = new Map<string, string[]>()
  for (const [root, set] of slugsByRoot) knownSlugsByRoot.set(root, [...set])
  // PowerShell takes no files from a search's output, and Claude Code's own rule loading on its views is undescribed.
  return { files, wholeFiles, searchFiles: new Set(), viewedWhole: new Set(), knownSlugsByRoot }
}
