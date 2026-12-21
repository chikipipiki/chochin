// A record file counts as known only when the agent saw it whole: a Read, `cat`/`bat`/`less`/`more` (not piped on),
// `Get-Content` without a line count, or `chochin show`. A partial view (content-mode Grep, `head`, `grep`, `sed -n`)
// neither marks it known nor briefs it, so the first edit under it still pauses with its Decision.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { BUNDLE_PATH, makeRepo, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

const RECORD = "docs/chochin/adr/a.md"

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r.write(RECORD, record({ title: "Decision A", scope: ["src/**"] })).commit()
}

class Session {
  readonly dir = mkdtempSync(join(tmpdir(), "chochin-views-"))
  constructor(readonly r: RepoFixture) {
    cleanups.push(() => rmSync(this.dir, { recursive: true, force: true }))
  }

  private run(event: "post-read" | "pre-edit", input: ClaudeHookInput): string {
    return new ClaudeAdapter({ stateDir: this.dir }).handle(event, { session_id: "s1", cwd: this.r.root, ...input })
  }

  grep(content: string, path = "docs"): string {
    return this.run("post-read", {
      tool_name: "Grep",
      tool_input: { path, output_mode: "content" },
      tool_response: { mode: "content", numFiles: 0, filenames: [], content, numLines: 1 },
    })
  }

  shell(command: string, tool = "Bash"): string {
    return this.run("post-read", { tool_name: tool, tool_use_id: "t1", tool_input: { command }, tool_response: { stdout: "x" } })
  }

  read(file: string): string {
    return this.run("post-read", { tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
  }

  /** Whether the first edit of src/service.cs (under the record) pauses. */
  editPauses(): boolean {
    const out = this.run("pre-edit", { tool_name: "Edit", tool_input: { file_path: join(this.r.root, "src/service.cs") } })
    return out.includes('"permissionDecision":"deny"')
  }
}

describe("a record seen in part is not known: the first edit under it still pauses", () => {
  it("content-mode Grep over the records folder (one heading line printed) neither briefs nor marks it known", () => {
    const s = new Session(repo())
    expect(s.grep(`${join(s.r.root, RECORD)}:8:# Decision A`)).toBe("")
    expect(s.editPauses()).toBe(true)
  })

  it.each([
    "head -3 docs/chochin/adr/a.md",
    "tail -n 5 docs/chochin/adr/a.md",
    "grep -n Decision docs/chochin/adr/a.md",
    "sed -n 1,5p docs/chochin/adr/a.md",
    "bat -r 1:3 docs/chochin/adr/a.md",
    "cat docs/chochin/adr/a.md | head -3",
    "git show HEAD:docs/chochin/adr/a.md",
  ])("%s", (command) => {
    const s = new Session(repo())
    expect(s.shell(command)).toBe("")
    expect(s.editPauses()).toBe(true)
  })

  it("PowerShell: Get-Content with a line count, or piped on, and Select-String", () => {
    for (const command of [
      "Get-Content docs/chochin/adr/a.md -TotalCount 3",
      "Get-Content docs/chochin/adr/a.md | Select-Object -First 3",
      "Select-String -Pattern Decision -Path docs/chochin/adr/a.md",
    ]) {
      const s = new Session(repo())
      s.shell(command, "PowerShell")
      expect(s.editPauses(), command).toBe(true)
    }
  })
})

describe("a record seen whole is known: the first edit under it does not pause", () => {
  it.each(["cat docs/chochin/adr/a.md", "less docs/chochin/adr/a.md", "more docs/chochin/adr/a.md", "bat docs/chochin/adr/a.md", "cat docs/chochin/adr/*.md", "chochin show a"])(
    "%s",
    (command) => {
      const s = new Session(repo())
      s.shell(command)
      expect(s.editPauses()).toBe(false)
    },
  )

  it("a Read of the record file, and PowerShell Get-Content of it", () => {
    const a = new Session(repo())
    a.read(RECORD)
    expect(a.editPauses()).toBe(false)

    const b = new Session(repo())
    b.shell("Get-Content docs/chochin/adr/a.md", "PowerShell")
    expect(b.editPauses()).toBe(false)
  })

  it.each([
    "node C:/Users/me/.claude/plugins/chochin/lib/chochin.mjs show a",
    "npx chochin show a",
    "& node C:\\tools\\chochin.mjs show a",
    "chochin -C src show a",
  ])("PowerShell: %s", (command) => {
    const s = new Session(repo())
    s.shell(command, "PowerShell")
    expect(s.editPauses()).toBe(false)
  })

  it("PowerShell: chochin refs or search marks nothing", () => {
    for (const command of ["npx chochin refs a", "chochin search decision"]) {
      const s = new Session(repo())
      s.shell(command, "PowerShell")
      expect(s.editPauses(), command).toBe(true)
    }
  })

  it("agy: view_file of the record makes it known; a run_command head of it does not", () => {
    const run = (r: RepoFixture, dir: string, name: string, args: Record<string, string>): void => {
      const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
      const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
      agy.handle("post-read", { ...base, toolCall: { name, args } })
      agy.handle("pre-invocation", base)
    }
    const edit = (r: RepoFixture, dir: string): string =>
      new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("pre-edit", {
        conversationId: "c1",
        workspacePaths: [r.root],
        cwd: r.root,
        toolCall: { name: "edit_file", args: { TargetFile: join(r.root, "src/service.cs") } },
      })

    const r1 = repo()
    const d1 = new Session(r1).dir
    run(r1, d1, "view_file", { AbsolutePath: join(r1.root, RECORD) })
    expect(edit(r1, d1)).not.toContain('"deny"')

    const r2 = repo()
    const d2 = new Session(r2).dir
    run(r2, d2, "run_command", { CommandLine: `head -3 ${RECORD}` })
    expect(edit(r2, d2)).toContain('"deny"')
  })
})

describe("a record named by a call that failed is not known: the first edit under it still pauses", () => {
  const failure = (s: Session, command: string, tool: string, error: string): string =>
    new ClaudeAdapter({ stateDir: s.dir }).handle("post-failure", {
      session_id: "s1",
      cwd: s.r.root,
      tool_name: tool,
      tool_use_id: "t1",
      tool_input: { command },
      error,
    })

  it.each([
    ["Bash", "chochin show a", "Exit code 127\nbash: chochin: command not found"],
    ["PowerShell", "chochin show a", "Exit code 1\nchochin : The term 'chochin' is not recognized as the name of a cmdlet"],
    ["Bash", "cat docs/chochin/adr/a.md", "Exit code 1\ncat: docs/chochin/adr/a.md: Permission denied"],
    // The failed call's output is read now, and still marks nothing known.
    ["Bash", "cat docs/chochin/adr/a.md && false", "Exit code 1\n---\nstatus: accepted\n---\n# Rec A\n"],
    ["Bash", "chochin show a && false", "Exit code 1\ndocs/chochin/adr/a.md\n# Rec A\n"],
  ])("Claude Code PostToolUseFailure, %s: %s", (tool, command, error) => {
    const s = new Session(repo())
    failure(s, command, tool, error)
    expect(s.editPauses()).toBe(true)
  })

  describe("agy run_command", () => {
    const edit = (r: RepoFixture, dir: string): string =>
      new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("pre-edit", {
        conversationId: "c1",
        workspacePaths: [r.root],
        cwd: r.root,
        toolCall: { name: "edit_file", args: { TargetFile: join(r.root, "src/service.cs") } },
      })
    const show = (r: RepoFixture, dir: string, outcome: { result?: string; error?: string }): void => {
      const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
      const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
      const toolCall = { id: "t1", name: "run_command", args: { CommandLine: `node '${BUNDLE_PATH}' show a` } }
      agy.handle("pre-shell", { ...base, toolCall })
      agy.handle("post-read", { ...base, toolCall, ...outcome })
      agy.handle("pre-invocation", base)
    }

    it.each<[string, { result?: string; error?: string }, boolean]>([
      ["exit 0: known", { result: "Command exited with code 0.\nCommand output:\n# Decision A\n" }, false],
      ["exit 1: not known", { result: "Command exited with code 1.\nCommand output:\nError: Cannot find module\n" }, true],
      ["an error: not known", { result: "", error: "sandbox: permission denied" }, true],
    ])("%s", (_label, outcome, pauses) => {
      const r = repo()
      const dir = new Session(r).dir
      show(r, dir, outcome)
      expect(edit(r, dir).includes('"deny"')).toBe(pauses)
    })
  })
})
