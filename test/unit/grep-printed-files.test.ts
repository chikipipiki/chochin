// A search (grep, rg, `git grep`) over several files shows only the files with matching lines, so when its output is
// known (Claude Code's stdout, agy's `result`) the files it read are the ones its output names, limited to those it was
// given. Review 7, finding 1.
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, agyShellFailed, agyShellOutput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, failedShellOutput } from "../../src/hooks/adapters/claude.ts"
import { onlyShellErrors, parseShellCommand } from "../../src/hooks/shell.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((c) => c())
})

const MODULES = ["auth", "billing", "cart"]

/** One record per module (`rec-<m>` scoped to `src/<m>/**`); only `src/auth/index.ts` holds `useAuth`. */
function modules(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  for (const m of MODULES) {
    r.write(`src/${m}/index.ts`, m === "auth" ? "export function useAuth() {}\n" : `export const ${m} = 1\n`)
    r.write(`docs/chochin/adr/rec-${m}.md`, record({ title: `Rec ${m}`, scope: [`src/${m}/**`] }))
  }
  return r.commit()
}

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const context = (raw: string): string =>
  raw ? ((JSON.parse(raw) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput?.additionalContext ?? "") : ""

/** Records a Claude Code hook output names. */
const briefed = (text: string): string[] => MODULES.filter((m) => text.includes(`rec-${m}  [`))

function claudePost(r: RepoFixture, command: string, response: unknown): string {
  return context(
    new ClaudeAdapter({ stateDir: stateDir() }).handle("post-read", {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "t1",
      tool_input: { command },
      tool_response: response,
    }),
  )
}

/** What bash prints for the command in the repo (grep's exit 1, no match, gives empty output). */
function run(r: RepoFixture, command: string): string {
  try {
    return execFileSync("bash", ["-c", command], { cwd: r.root, encoding: "utf8" })
  } catch (err) {
    return (err as { stdout?: string }).stdout ?? ""
  }
}

const abs = (r: RepoFixture, ...rels: string[]): string[] => rels.map((rel) => join(r.root, rel))

describe("parseShellCommand: a search over several files reads the files its output names", () => {
  it.each([
    "grep -n useAuth src/*/index.ts",
    "grep -n useAuth src/auth/index.ts src/billing/index.ts src/cart/index.ts",
    "grep -n useAuth src/{auth,billing,cart}/index.ts",
    "rg -n useAuth src/*/index.ts",
    "git grep -n useAuth -- src/*/index.ts",
  ])("%s: only the file that matched", (command) => {
    const r = modules()
    const out = "src/auth/index.ts:1:export function useAuth() {}\n"
    expect(parseShellCommand(command, r.root, { stdout: out, globstar: false }).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it("with real output: a glob with files that do not match", () => {
    const r = modules()
    const command = "grep -n useAuth src/*/index.ts"
    expect(parseShellCommand(command, r.root, { stdout: run(r, command) }).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it("output from another command in the line counts only for the files the search was given", () => {
    const r = modules()
    const command = "grep -n useAuth src/auth/index.ts src/billing/index.ts; echo src/cart/index.ts:1:x"
    const out = "src/auth/index.ts:1:export function useAuth() {}\nsrc/cart/index.ts:1:x\n"
    expect(parseShellCommand(command, r.root, { stdout: out }).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it("empty output (printed nothing) reads nothing; unknown output keeps the files given", () => {
    const r = modules()
    const command = "grep -n nothing src/*/index.ts"
    expect(parseShellCommand(command, r.root, { stdout: "" }).files).toEqual([])
    expect(parseShellCommand(command, r.root).files).toEqual(
      abs(r, "src/auth/index.ts", "src/billing/index.ts", "src/cart/index.ts"),
    )
  })

  it("one named file: grep prints no path, so it is the read when it printed a line that is not an error", () => {
    const r = modules()
    const command = "grep -n useAuth src/auth/index.ts"
    expect(parseShellCommand(command, r.root, { stdout: "1:export function useAuth() {}\n" }).files).toEqual(
      abs(r, "src/auth/index.ts"),
    )
    expect(parseShellCommand(command, r.root, { stdout: "" }).files).toEqual([])
    expect(parseShellCommand(command, r.root).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it.each([
    "grep: src/auth/index.ts: Permission denied\n",
    "grep: src/nope.ts: No such file or directory\n",
    "rg: src/nope.ts: No such file or directory (os error 2)\n",
    "wc: src/nope.ts: No such file or directory\n(eval):1: command not found: nope\n",
  ])("one named file: an error alone prints none of it (%j)", (out) => {
    const r = modules()
    expect(parseShellCommand("grep -n useAuth src/auth/index.ts && wc -l src/nope.ts", r.root, { stdout: out }).files).toEqual(
      [],
    )
  })

  it.each([
    ["grep -hn useAuth src/*/index.ts", "grep"],
    ["grep --no-filename -n useAuth src/*/index.ts", "grep"],
    ["rg -I useAuth src/*/index.ts", "rg"],
  ])("%s prints no paths: any line printed counts every file given", (command) => {
    const r = modules()
    const all = abs(r, "src/auth/index.ts", "src/billing/index.ts", "src/cart/index.ts")
    expect(parseShellCommand(command, r.root, { stdout: "export function useAuth() {}\n" }).files).toEqual(all)
    expect(parseShellCommand(command, r.root, { stdout: "" }).files).toEqual([])
  })

  it("a value flag ending in h is not -h: `grep -e h` still reads the files its output names", () => {
    const r = modules()
    const out = "src/auth/index.ts:1:export function useAuth() {}\n"
    expect(parseShellCommand("grep -e h src/*/index.ts", r.root, { stdout: out }).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it("cat over the same glob still reads every file (it prints them all)", () => {
    const r = modules()
    const command = "cat src/*/index.ts"
    expect(parseShellCommand(command, r.root, { stdout: run(r, command) }).files).toEqual(
      abs(r, "src/auth/index.ts", "src/billing/index.ts", "src/cart/index.ts"),
    )
  })
})

describe("output that is only shell errors counts as nothing printed", () => {
  // zsh aborts the command an unmatched glob is in, printing only its own error; `src/a*/index.ts` expands to one file.
  const ABORTED = 'grep -rln "useAuth" src --include=*.cs; grep -rn useAuth src/a*/index.ts | head'
  const ZSH_NOMATCH = "(eval):1: no matches found: --include=*.cs\n"

  it.each([
    ZSH_NOMATCH,
    "zsh:1: no matches found: --include=*.cs",
    "zsh: command not found: nope\n",
    "bash: line 1: nope: command not found\n",
    "-bash: nope: command not found\n",
    "sh: 1: Syntax error: \"(\" unexpected\n",
    "(eval):1: parse error near `)'\n\n",
    "bash: src/nope.sh: No such file or directory\n",
  ])("%j", (out) => {
    expect(onlyShellErrors(out)).toBe(true)
  })

  it.each(["", "\n", "1:export function useAuth() {}\n(eval):1: command not found: nope\n", "grep: x: No such file or directory\n", "shoes: none\n"])(
    "not only shell errors: %j",
    (out) => {
      expect(onlyShellErrors(out)).toBe(false)
    },
  )

  it("an aborted line reads nothing from any segment: the one-file search, a cat, a chochin show", () => {
    const r = modules()
    expect(parseShellCommand(ABORTED, r.root, { stdout: ZSH_NOMATCH }).files).toEqual([])
    const parsed = parseShellCommand("cat src/auth/index.ts; chochin show rec-auth; nope", r.root, {
      stdout: "zsh: command not found: nope\n",
    })
    expect(parsed.files).toEqual([])
    expect(parsed.wholeFiles.size).toBe(0)
    expect(parsed.knownSlugsByRoot.size).toBe(0)
    // Unknown output: the arguments, as before.
    expect(parseShellCommand(ABORTED, r.root).files).toEqual(abs(r, "src/auth/index.ts"))
  })

  it("a shell error beside real output leaves the reads", () => {
    const r = modules()
    const out = "1:export function useAuth() {}\n(eval):1: command not found: nope\n"
    expect(parseShellCommand("grep -n useAuth src/auth/index.ts; nope", r.root, { stdout: out }).files).toEqual(
      abs(r, "src/auth/index.ts"),
    )
    expect(parseShellCommand("cat src/cart/index.ts; nope", r.root, { stdout: `export const cart = 1\n${out}` }).files).toEqual(
      abs(r, "src/cart/index.ts"),
    )
  })

  it("Claude Code: PostToolUse whose stdout is zsh's glob error briefs nothing", () => {
    const r = modules()
    expect(claudePost(r, ABORTED, { stdout: ZSH_NOMATCH, stderr: "" })).toBe("")
  })

  it("agy: a run_command result that is only a shell error briefs nothing", () => {
    const r = modules()
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    const toolCall = { id: "x1", name: "run_command", args: { CommandLine: ABORTED } }
    agy.handle("pre-shell", { ...base, toolCall })
    agy.handle("post-read", { ...base, toolCall, result: `Command exited with code 1.\n\nCommand output:\n${ZSH_NOMATCH}`, error: "" })
    expect(agy.handle("pre-invocation", base)).toBe("{}")
  })
})

describe("Claude Code: a failed call's output is its PostToolUseFailure `error` after the exit-code line", () => {
  it.each([
    [{ error: "Exit code 1\nsrc/a.ts:1:x\nwc: nope: No such file or directory" }, "src/a.ts:1:x\nwc: nope: No such file or directory"],
    [{ error: "Exit code 1\r\nx\r\n" }, "x\r\n"],
    [{ error: "Exit code 1" }, ""],
    [{ error: "Exit code 2\n" }, ""],
    [{ error: "Exit code 1\nsrc/a.ts:1:x", is_interrupt: true }, ""],
    [{ error: "Exit code 143\nsrc/a.ts:1:x\nCommand timed out after 2m 0s" }, ""],
    [{ error: "spawn /bin/zsh ENOENT" }, ""],
    [{}, ""],
  ])("%j gives %j", (input, out) => {
    expect(failedShellOutput(input)).toBe(out)
  })

  function failure(r: RepoFixture, command: string, error: string, extra: Record<string, unknown> = {}): string {
    const adapter = new ClaudeAdapter({ stateDir: stateDir() })
    const base = { session_id: "s1", cwd: r.root, tool_name: "Bash", tool_use_id: "t1", tool_input: { command } }
    adapter.handle("pre-shell", base)
    return context(adapter.handle("post-failure", { ...base, error, ...extra }))
  }

  it("an && chain that failed after a search briefs the files the search printed", () => {
    const r = modules()
    const command = "grep -n useAuth src/*/index.ts && wc -l src/nope.ts"
    const error = "Exit code 1\nsrc/auth/index.ts:1:export function useAuth() {}\nwc: src/nope.ts: No such file or directory\n"
    expect(briefed(failure(r, command, error))).toEqual(["auth"])
  })

  it("a one-file search in a failed chain is the read only when it printed a line that is not an error", () => {
    const r = modules()
    const command = "grep -n useAuth src/auth/index.ts && wc -l src/nope.ts"
    expect(briefed(failure(r, command, "Exit code 1\n1:export function useAuth() {}\nwc: src/nope.ts: No such file or directory"))).toEqual(
      ["auth"],
    )
    expect(failure(r, command, "Exit code 1\nwc: src/nope.ts: No such file or directory")).toBe("")
  })

  it("an interrupted or timed-out call, or one with no exit-code line, reads nothing from its error", () => {
    const r = modules()
    const command = "grep -n useAuth src/*/index.ts"
    const lines = "src/auth/index.ts:1:export function useAuth() {}\n"
    expect(failure(r, command, `Exit code 1\n${lines}`, { is_interrupt: true })).toBe("")
    expect(failure(r, command, `Exit code 143\n${lines}Command timed out after 2m 0s\n`)).toBe("")
    expect(failure(r, command, lines)).toBe("")
  })
})

describe("Claude Code: a search over several files briefs the records of the files it printed", () => {
  it.each(["grep -n useAuth src/*/index.ts", "grep -n useAuth src/auth/index.ts src/billing/index.ts src/cart/index.ts"])(
    "%s briefs rec-auth only",
    (command) => {
      const r = modules()
      expect(briefed(claudePost(r, command, { stdout: run(r, command), stderr: "" }))).toEqual(["auth"])
    },
  )

  it("an empty stdout is passed through: a search that printed nothing briefs nothing", () => {
    const r = modules()
    const command = "grep -n nothing src/*/index.ts"
    expect(claudePost(r, command, { stdout: "", stderr: "" })).toBe("")
    // A response without stdout keeps the files given.
    expect(briefed(claudePost(r, command, { stderr: "" }))).toEqual(MODULES)
  })

  it("PostToolUseFailure (grep's exit 1: no match) reads nothing from a search over several files", () => {
    const r = modules()
    const command = "grep -n useAuth2 src/*/index.ts"
    const adapter = new ClaudeAdapter({ stateDir: stateDir() })
    const base = { session_id: "s1", cwd: r.root, tool_name: "Bash", tool_use_id: "t1", tool_input: { command } }
    adapter.handle("pre-shell", base)
    expect(adapter.handle("post-failure", { ...base, error: "Exit code 1" })).toBe("")
  })
})

describe("agy: run_command's `result` is the command's output", () => {
  it.each([
    ["Command exited with code 0.\n\nCommand output:\nsrc/a.ts:1:x\n", "src/a.ts:1:x\n"],
    ["Command exited with code 0.\nCommand output:\r\nx\n", "x\n"],
    ["Duration: 1.2s\nCommand exited with code 0.\n\nCommand output:\nsrc/a.ts:1:x\n", "src/a.ts:1:x\n"],
    ["Duration: 1.2s\n\nCommand exited with code 0.\n\nCommand output:\nsrc/a.ts:1:x\n", "src/a.ts:1:x\n"],
    [
      "The tool's output was truncated due to length.\n\nHere is a preview of the output:\nCommand exited with code 0.\nCommand output:\nsrc/a.ts:1:x\n",
      "src/a.ts:1:x\n",
    ],
    [
      "The tool's output was truncated due to length.\n\nHere is a preview of the output:\n\nDuration: 3s\n\nCommand exited with code 1.\nCommand output:\nsrc/a.ts:1:x\n",
      "src/a.ts:1:x\n",
    ],
    ["Command exited with code 1.", ""],
    ["Command exited with code 1.\n", ""],
    ["", ""],
    ["src/a.ts:1:x\n", "src/a.ts:1:x\n"],
    ["echo\nCommand exited with code 1.\n", "echo\nCommand exited with code 1.\n"],
  ])("%j gives %j", (result, out) => {
    expect(agyShellOutput({ result, error: "" })).toBe(out)
  })

  it("agyShellFailed strips Duration: and truncation wrappers, and ignores EXIT_HEADER inside stdout", () => {
    expect(agyShellFailed({ result: "Duration: 1.2s\nCommand exited with code 1.\n" })).toBe(true)
    expect(agyShellFailed({ result: "Duration: 1.2s\nCommand exited with code 0.\n" })).toBe(false)
    expect(
      agyShellFailed({
        result:
          "The tool's output was truncated due to length.\n\nHere is a preview of the output:\nCommand exited with code 2.\nCommand output:\nx\n",
      }),
    ).toBe(true)
    expect(agyShellFailed({ result: "log line\nCommand exited with code 1.\n" })).toBe(false)
    expect(agyShellFailed({ result: "Command exited with code 0.\nCommand output:\nCommand exited with code 1.\n" })).toBe(
      false,
    )
  })

  it("no result: unknown, unless the call failed (then nothing printed)", () => {
    expect(agyShellOutput({})).toBeUndefined()
    expect(agyShellOutput({ error: "command failed" })).toBe("")
  })

  function agyRun(r: RepoFixture, command: string, result?: string): string {
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    const toolCall = { id: "x1", name: "run_command", args: { CommandLine: command } }
    agy.handle("pre-shell", { ...base, toolCall })
    agy.handle("post-read", { ...base, toolCall, ...(result === undefined ? {} : { result, error: "" }) })
    const raw = agy.handle("pre-invocation", base)
    const steps = (JSON.parse(raw) as { injectSteps?: Array<{ systemMessage: { systemMessage: string } }> }).injectSteps
    return steps?.map((s) => s.systemMessage.systemMessage).join("\n") ?? ""
  }

  it("a glob search, exit 0: only the file it printed", () => {
    const r = modules()
    const command = "grep -n useAuth src/*/index.ts"
    const result = `Command exited with code 0.\n\nCommand output:\n${run(r, command)}`
    expect(briefed(agyRun(r, command, result))).toEqual(["auth"])
  })

  it("a glob search, exit 1 with no output: nothing", () => {
    const r = modules()
    expect(agyRun(r, "grep -n nothing src/*/index.ts", "Command exited with code 1.")).toBe("")
  })

  it("no result field: the files given, as before", () => {
    const r = modules()
    expect(briefed(agyRun(r, "grep -n nothing src/*/index.ts"))).toEqual(MODULES)
  })

  it.each([
    ["grep -rn useAuth src/", "src/auth/index.ts:1:export function useAuth() {}\n"],
    ["rg -n useAuth", "src/auth/index.ts:1:export function useAuth() {}\n"],
  ])("%s (no file named) briefs from the output, as on Claude Code", (command, out) => {
    const r = modules()
    expect(briefed(agyRun(r, command, `Command exited with code 0.\n\nCommand output:\n${out}`))).toEqual(["auth"])
  })

  it("bare `git diff` briefs the files its patch names", () => {
    const r = modules()
    r.write("src/cart/index.ts", "export const cart = 2\n")
    pastClockSlack()
    const result = `Command exited with code 0.\n\nCommand output:\n${run(r, "git diff")}`
    expect(briefed(agyRun(r, "git diff", result))).toEqual(["cart"])
  })
})
