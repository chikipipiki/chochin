// A search (grep, rg, `git grep`) over several files shows only the files with matching lines, so when its output is
// known (Claude Code's stdout, agy's `result`) the files it read are the ones its output names, limited to those it was
// given. Review 7, finding 1.
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, agyShellOutput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter } from "../../src/hooks/adapters/claude.ts"
import { parseShellCommand } from "../../src/hooks/shell.ts"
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
  r.commit()
  pastClockSlack()
  return r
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

  it("one named file: grep prints no path, so it is the read when anything was printed", () => {
    const r = modules()
    const command = "grep -n useAuth src/auth/index.ts"
    expect(parseShellCommand(command, r.root, { stdout: "1:export function useAuth() {}\n" }).files).toEqual(
      abs(r, "src/auth/index.ts"),
    )
    expect(parseShellCommand(command, r.root, { stdout: "" }).files).toEqual([])
    expect(parseShellCommand(command, r.root).files).toEqual(abs(r, "src/auth/index.ts"))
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
    ["Command exited with code 1.", ""],
    ["Command exited with code 1.\n", ""],
    ["", ""],
    ["src/a.ts:1:x\n", "src/a.ts:1:x\n"],
  ])("%j gives %j", (result, out) => {
    expect(agyShellOutput({ result, error: "" })).toBe(out)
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
