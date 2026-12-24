// A search's lines say only that a word matched: on Claude Code a record they alone drew by scope is named (slug,
// status, title), not summarised, and left unseen, so a later read of a file under it, or its first edit, tells it.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative, sep } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, claudeContext, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { parseShellCommand } from "../../src/hooks/shell.ts"
import { AdrBriefingSource, listedKey, recordKey } from "../../src/hooks/sources/adr.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
    .write("docs/chochin/adr/a.md", record({ title: "Decision A", scope: ["src/**"] }))
    .write("src/a.ts", "export const a = 1\n")
    .write("src/b.ts", "export const b = 1\n")
    .commit()
}

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const SUMMARY = "a  [accepted]  Decision A — Do the thing."
const NAMED = "  a  [accepted]  Decision A"

class Session {
  readonly dir = stateDir()
  constructor(readonly r: RepoFixture) {}

  private handle(event: "post-read" | "pre-edit", input: ClaudeHookInput): Record<string, any> {
    const raw = new ClaudeAdapter({ stateDir: this.dir, platform: "linux" }).handle(event, {
      session_id: "s1",
      cwd: this.r.root,
      ...input,
    })
    return raw ? (JSON.parse(raw) as Record<string, any>) : {}
  }

  bash(command: string, stdout: string): string {
    const out = this.handle("post-read", {
      tool_name: "Bash",
      tool_use_id: "t1",
      tool_input: { command },
      tool_response: { stdout, stderr: "", interrupted: false },
    })
    return out.hookSpecificOutput?.additionalContext ?? ""
  }

  grep(content: string): string {
    const out = this.handle("post-read", {
      tool_name: "Grep",
      tool_input: { output_mode: "content" },
      tool_response: { mode: "content", numFiles: 0, filenames: [], content },
    })
    return out.hookSpecificOutput?.additionalContext ?? ""
  }

  read(rel: string): string {
    const out = this.handle("post-read", { tool_name: "Read", tool_input: { file_path: join(this.r.root, rel) } })
    return out.hookSpecificOutput?.additionalContext ?? ""
  }

  /** The edit's deny reason, or "" when it goes through. */
  edit(rel: string): string {
    const out = this.handle("pre-edit", { tool_name: "Edit", tool_input: { file_path: join(this.r.root, rel) } })
    return out.hookSpecificOutput?.permissionDecision === "deny" ? out.hookSpecificOutput.permissionDecisionReason : ""
  }
}

const LINES = "src/a.ts:1:export const a = 1\nsrc/b.ts:1:export const b = 1\n"

describe("a record only a search's lines drew is named, not summarised (Claude Code)", () => {
  it("names it once under its own header; the first edit under it still pauses with the summary", () => {
    const s = new Session(repo())
    const out = s.bash('grep -rn "const" src/', LINES)
    expect(out.split("\n")).toEqual([
      "Records that apply to the files your search printed lines of, named only (`chochin show <slug>` shows one; reading such a file whole tells it, and the first edit under it pauses with it):",
      NAMED,
    ])
    expect(s.bash('grep -rn "const" src/', LINES)).toBe("")
    const paused = s.edit("src/a.ts")
    expect(paused).toContain("Edit paused once")
    expect(paused).toContain(SUMMARY)
  })

  it("a later whole read of a file under it tells the summary once", () => {
    const s = new Session(repo())
    s.bash("rg -n const src", LINES)
    expect(s.read("src/b.ts")).toContain(SUMMARY)
    expect(s.read("src/a.ts")).toBe("")
    expect(s.edit("src/a.ts")).toBe("")
  })

  it.each([
    ["grep -n const src/a.ts; cat src/b.ts", "export const a = 1\nexport const b = 1\n"],
    ["grep -n const src/a.ts && cat src/a.ts", "1:export const a = 1\nexport const a = 1\n"],
    ["git diff HEAD~0 -- src/a.ts; grep -n const src/a.ts", "1:export const a = 1\n"],
  ])("summarises it when the same command also showed a file it covers otherwise: %s", (command, stdout) => {
    const s = new Session(repo())
    const out = s.bash(command, stdout)
    expect(out).toContain(SUMMARY)
    expect(out).not.toContain("named only")
  })

  it("keeps a marker hit whole: it is specific", () => {
    const r = repo()
      .write("docs/chochin/adr/m.md", record({ title: "Marked", scope: ["web/**"] }))
      .write("web/x.ts", "x\n")
      .write("src/a.ts", "// ADR m: why\nexport const a = 1\n")
      .commit()
    const out = new Session(r).bash("grep -rn const src/", "src/a.ts:2:export const a = 1\n")
    expect(out).toContain("m  [accepted]  Marked — Do the thing.  (docs/chochin/adr/m.md; marker src/a.ts:1)")
    expect(out).toContain(NAMED)
    expect(out).not.toContain(SUMMARY)
  })

  it("Claude Code's Grep tool in content mode names it too", () => {
    const s = new Session(repo())
    const out = s.grep("src/a.ts:1:export const a = 1")
    expect(out).toContain(NAMED)
    expect(out).not.toContain(SUMMARY)
    expect(s.edit("src/a.ts")).toContain(SUMMARY)
  })

  it("agy names it only for a search, leaving the summary for the first edit deny reason", () => {
    const r = repo()
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    agy.handle("post-read", {
      ...base,
      toolCall: { name: "run_command", args: { CommandLine: "grep -rn const src/" } },
      result: `Command exited with code 0.\nCommand output:\n${LINES}`,
    })
    const text = agy.handle("pre-invocation", base)
    expect(text).toContain(NAMED)
    expect(text).toContain("named only")
    expect(text).not.toContain(SUMMARY)
    const edit = JSON.parse(
      agy.handle("pre-edit", {
        ...base,
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/a.ts") } },
      }),
    ) as { decision: string; reason?: string }
    expect(edit.decision).toBe("deny")
    expect(edit.reason).toContain(SUMMARY)
  })

  it("a queued name gives way to the summary told since", () => {
    const r = repo()
    const source = new AdrBriefingSource()
    const listed = {
      sourceId: "adr",
      keys: [listedKey(r.root, "a")],
      data: { entry: "listed", line: NAMED, record: recordKey(r.root, "a") },
    }
    expect(source.render([listed], claudeContext())).toContain(NAMED)
    expect(source.render([listed], claudeContext(), { shown: new Set([recordKey(r.root, "a")]) })).toBeNull()
  })

  it("same-turn agy grep then edit_file on the same file emits only the edit-pause summary", () => {
    const r = repo()
    const store = new FileSessionStore(stateDir())
    const agy = new AgyAdapter({ store, bundle: BUNDLE_PATH })
    const base = { conversationId: "c-edit", workspacePaths: [r.root], cwd: r.root }
    agy.handle("post-read", {
      ...base,
      toolCall: { id: "g1", name: "run_command", args: { CommandLine: "grep -rn const src/" } },
      result: `Command exited with code 0.\nCommand output:\n${LINES}`,
    })
    const edit = JSON.parse(
      agy.handle("pre-edit", {
        ...base,
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/a.ts") } },
      }),
    ) as { decision: string; reason?: string }
    expect(edit.decision).toBe("deny")
    expect(edit.reason).toContain(SUMMARY)
    expect(edit.reason).not.toContain("named only")
    expect(store.read("c-edit").pending).toEqual([])
    expect(agy.handle("pre-invocation", base)).toBe("{}")
  })

  it("same-turn agy grep then shell write on the same file emits only the shell-change summary at PreInvocation", () => {
    const r = repo()
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c-shell", workspacePaths: [r.root], cwd: r.root }
    agy.handle("post-read", {
      ...base,
      toolCall: { id: "g1", name: "run_command", args: { CommandLine: "grep -rn const src/" } },
      result: `Command exited with code 0.\nCommand output:\n${LINES}`,
    })
    const writeCall = { id: "w1", name: "run_command", args: { CommandLine: "echo '// changed' >> src/a.ts" } }
    agy.handle("pre-shell", { ...base, toolCall: writeCall })
    pastClockSlack()
    r.write("src/a.ts", "export const a = 1\n// changed\n")
    agy.handle("post-read", { ...base, toolCall: writeCall, result: "Command exited with code 0.\n" })
    const text = agy.handle("pre-invocation", base)
    expect(text).toContain(SUMMARY)
    expect(text).toContain("changed while your shell command ran")
    expect(text).not.toContain("named only")
  })

  it("same-command agy shell write + grep emits only the shell-change summary at PreInvocation", () => {
    const r = repo()
    const store = new FileSessionStore(stateDir())
    const agy = new AgyAdapter({ store, bundle: BUNDLE_PATH })
    const base = { conversationId: "c-write-grep", workspacePaths: [r.root], cwd: r.root }
    const cmd = { id: "wg1", name: "run_command", args: { CommandLine: "echo '// changed' >> src/a.ts && grep -rn const src/" } }
    agy.handle("pre-shell", { ...base, toolCall: cmd })
    pastClockSlack()
    r.write("src/a.ts", "export const a = 1\n// changed\n")
    agy.handle("post-read", {
      ...base,
      toolCall: cmd,
      result: `Command exited with code 0.\nCommand output:\n${LINES}`,
    })
    expect(store.read("c-write-grep").pending.every((p) => p.data.entry !== "listed")).toBe(true)
    const text = agy.handle("pre-invocation", base)
    expect(text).toContain(SUMMARY)
    expect(text).toContain("changed while your shell command ran")
    expect(text).not.toContain("named only")
  })

  it("same-turn agy grep then read_file drops the queued listed item in favor of the full summary", () => {
    const r = repo()
    const store = new FileSessionStore(stateDir())
    const agy = new AgyAdapter({ store, bundle: BUNDLE_PATH })
    const base = { conversationId: "c-grep-read", workspacePaths: [r.root], cwd: r.root }
    agy.handle("post-read", {
      ...base,
      toolCall: { id: "g1", name: "run_command", args: { CommandLine: "grep -rn const src/" } },
      result: `Command exited with code 0.\nCommand output:\n${LINES}`,
    })
    agy.handle("post-read", {
      ...base,
      toolCall: { id: "r1", name: "read_file", args: { Path: join(r.root, "src/a.ts") } },
    })
    expect(store.read("c-grep-read").pending.every((p) => p.data.entry !== "listed")).toBe(true)
    const text = agy.handle("pre-invocation", base)
    expect(text).toContain(SUMMARY)
    expect(text).not.toContain("named only")
  })
})

describe("parseShellCommand: which files only a search showed, and which a one-file view showed", () => {
  const rels = (r: RepoFixture, set: ReadonlySet<string>): string[] =>
    [...set].map((f) => relative(r.root, f).split(sep).join("/")).sort()

  it.each<[string, string | undefined, string[], string[]]>([
    ["grep -rn const src/", LINES, ["src/a.ts", "src/b.ts"], []],
    ["grep -n const src/a.ts", "1:x\n", ["src/a.ts"], []],
    ["grep -n const src/a.ts src/b.ts", undefined, ["src/a.ts", "src/b.ts"], []],
    ["grep -n const src/a.ts; cat src/a.ts", "1:x\nx\n", [], ["src/a.ts"]],
    ["cat src/a.ts", "x\n", [], ["src/a.ts"]],
    ["head -n 5 src/a.ts", "x\n", [], ["src/a.ts"]],
    ["sed -n '1,5p' src/a.ts", "x\n", [], ["src/a.ts"]],
    ["sed -n 1p src/a.ts; sed -n 1p src/b.ts", "x\n", [], ["src/a.ts", "src/b.ts"]],
    ["cat src/a.ts src/b.ts", "x\n", [], []],
    ["cat src/a.ts | head -3", "x\n", [], []],
    ["tail -n 5 src/a.ts", "x\n", [], []],
    ["sed 1p src/a.ts", "x\n", [], []],
    ["sed -n -i 1p src/a.ts", "", [], []],
    ["sed -n '5,$p' src/a.ts", "x\n", [], ["src/a.ts"]],
    ["sed -n -e '1,5p' src/a.ts", "x\n", [], ["src/a.ts"]],
    ["sed -n '/foo/,/bar/p' src/a.ts", "x\n", [], []],
    ["sed -n '/export/p' src/a.ts", "x\n", [], []],
    ["sed -n '1,5p;/x/p' src/a.ts", "x\n", [], []],
    ["head -50 src/a.ts 2>/dev/null", "x\n", [], []],
    ["cat src/a.ts > /tmp/x.ts", "", [], []],
    ["cat src/a.ts >> /tmp/x.ts", "", [], []],
    ["cat src/a.ts &> /tmp/x.ts", "", [], []],
    ["sed -n '1,20p' src/a.ts 2>&1", "x\n", [], []],
    ["cat src/a.ts 2>/dev/null; head -3 src/b.ts", "x\n", [], ["src/b.ts"]],
  ])("%s", (command, stdout, searched, viewed) => {
    const r = repo()
    const parsed = parseShellCommand(command, r.root, { stdout })
    expect(rels(r, parsed.searchFiles)).toEqual(searched)
    expect(rels(r, parsed.viewedWhole)).toEqual(viewed)
  })
})
