// A shell comparison that finds more changed files than `briefing.mass-change` is told in one line: no records, nothing
// marked shown or queued, and the files are not the session's own.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { readConfig } from "../../src/core/config.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r.write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
}

/** Writes `n` files under src/gen/, as a codegen or another session would. */
function writeMany(r: RepoFixture, n: number, content = "x\n"): void {
  for (let i = 0; i < n; i++) r.write(`src/gen/f${i}.ts`, content)
}

const LONG = "// one\n// two\n// three\nx()\n"
const LINE = (n: number): string =>
  `${n} files changed while your command ran, probably another session; \`chochin for <path>\` if any are yours.`

interface Out {
  decision?: string
  reason?: string
  hookSpecificOutput?: { additionalContext?: string; permissionDecision?: string }
}

class Session {
  readonly dir = stateDir()
  constructor(readonly r: RepoFixture) {}

  private run(event: "pre-shell" | "post-read" | "pre-edit" | "stop", input: ClaudeHookInput): Out {
    if (event === "pre-shell") pastClockSlack()
    const raw = new ClaudeAdapter({ stateDir: this.dir, platform: "linux" }).handle(event, input)
    return raw ? (JSON.parse(raw) as Out) : {}
  }

  private call(id: string, command: string, background = false): ClaudeHookInput {
    const input = background ? { command, run_in_background: true } : { command }
    return { session_id: "s1", cwd: this.r.root, tool_name: "Bash", tool_use_id: id, tool_input: input }
  }

  shell(command: string, id: string, act: () => void = () => {}): Out {
    this.run("pre-shell", this.call(id, command))
    act()
    return this.run("post-read", { ...this.call(id, command), tool_response: { stdout: "" } })
  }

  /** A Bash call cut off before its post hook (the user cancelled it). */
  cutOff(command: string, id: string, act: () => void): void {
    this.run("pre-shell", this.call(id, command))
    act()
  }

  background(command: string, id: string, taskId: string, act: () => void = () => {}): Out {
    this.run("pre-shell", this.call(id, command, true))
    act()
    return this.run("post-read", { ...this.call(id, command, true), tool_response: { stdout: "", backgroundTaskId: taskId } })
  }

  edit(file: string): Out {
    return this.run("pre-edit", { session_id: "s1", cwd: this.r.root, tool_name: "Edit", tool_input: { file_path: join(this.r.root, file) } })
  }

  stop(tasks: unknown[] = []): Out {
    return this.run("stop", { session_id: "s1", cwd: this.r.root, background_tasks: tasks })
  }

  state() {
    return new FileSessionStore(this.dir).read("s1")
  }
}

const context = (out: Out): string => out.hookSpecificOutput?.additionalContext ?? ""

describe("a mass change after a shell call is one line", () => {
  it("over 30 files: one line in the context, no block, no record shown, nothing queued, not the session's files", () => {
    const r = repo()
    const s = new Session(r)
    const out = s.shell("npm run gen", "tu-1", () => writeMany(r, 31))
    expect(out.decision).toBeUndefined()
    expect(context(out)).toBe(LINE(31))
    expect(s.state().shell).toBeUndefined()
    expect(s.state().pending).toEqual([])
    expect(s.state().shown).toEqual([])
    expect(s.state().files).toBeUndefined()
    // The record was not marked shown: the first edit of a folded file still pauses with it.
    const edit = s.edit("src/gen/f0.ts")
    expect(edit.hookSpecificOutput?.permissionDecision).toBe("deny")
    expect(JSON.stringify(edit)).toContain("Decision A")
  })

  it("at 30 files the records are told as before", () => {
    const r = repo()
    const s = new Session(r)
    const out = s.shell("npm run gen", "tu-1", () => writeMany(r, 30))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("and 20 more, which changed while your shell command ran")
    expect(out.reason).toContain("Decision A")
    expect(s.state().files?.[r.root]).toHaveLength(30)
  })

  it("reads briefing.mass-change from the repo's config", () => {
    const r = repo()
    r.write(".chochin.yaml", "comments:\n  rule: RULES.md\nbriefing:\n  mass-change: 3\n").commit()
    expect(readConfig(r.root).config.briefing.massChange).toBe(3)
    const s = new Session(r)
    expect(context(s.shell("gen", "tu-1", () => writeMany(r, 4)))).toBe(LINE(4))
    expect(s.shell("gen", "tu-2", () => r.write("src/one.ts", "1\n")).reason).toContain("apply to src/one.ts, which changed while")
  })

  it("defaults to 30", () => {
    expect(readConfig(repo().root).config.briefing.massChange).toBe(30)
  })

  it("leaves the folded files out of Stop's comment check", () => {
    const r = repo()
    const s = new Session(r)
    s.shell("gen", "tu-1", () => writeMany(r, 31, LONG))
    // Lint passes and no own file has a long comment: Stop has nothing to block on.
    expect(s.stop()).toEqual({})
  })
})

describe("a mass change compared at Stop is one line too", () => {
  it("a background command's: Stop passes, the line comes at the next tool call, the files are not noted", () => {
    const r = repo()
    const s = new Session(r)
    s.background("gen", "tu-1", "bg1")
    writeMany(r, 31, LONG)
    expect(s.stop()).toEqual({})
    expect(s.state().files).toBeUndefined()
    expect(s.state().pending).toHaveLength(1)
    expect(context(s.shell("true", "tu-2"))).toBe(LINE(31))
    expect(s.state().pending).toEqual([])
    expect(s.state().shown.filter((k) => k.endsWith("\0a"))).toEqual([])
  })

  it("a cut-off call's, at a Stop the checks block: the check lines first, then the line", () => {
    const r = repo()
    const s = new Session(r)
    // An own write with a long comment, then a cut-off call during which many files change.
    s.edit("src/mine.ts")
    s.edit("src/mine.ts")
    r.write("src/mine.ts", LONG)
    s.cutOff("gen", "tu-1", () => writeMany(r, 31, LONG))
    const out = s.stop()
    expect(out.decision).toBe("block")
    const reason = out.reason ?? ""
    expect(reason).toMatch(/^1 comment\(s\) longer than/)
    expect(reason).toContain("src/mine.ts:1")
    expect(reason).not.toContain("src/gen/")
    expect(reason.split("\n").at(-1)).toBe(LINE(31))
    expect(s.state().files?.[r.root]).toEqual(["src/mine.ts"])
    expect(s.state().pending).toEqual([])
  })
})

describe("agy: a mass change is queued as its one line", () => {
  it("the next PreInvocation carries the line and no record", () => {
    const r = repo()
    const dir = stateDir()
    const agy = (event: "pre-shell" | "post-read" | "pre-invocation", input: AgyHookInput): string => {
      if (event === "pre-shell") pastClockSlack()
      return new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle(event, input)
    }
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    const toolCall = { id: "x1", name: "run_command", args: { CommandLine: "npm run gen" } }
    agy("pre-shell", { ...base, toolCall })
    writeMany(r, 31)
    expect(agy("post-read", { ...base, toolCall })).toBe("{}")
    const next = agy("pre-invocation", base)
    expect(next).toContain("31 files changed while your command ran, probably another session;")
    expect(next).not.toContain("Decision A")
    expect(new FileSessionStore(dir).read("c1").files).toBeUndefined()
    expect(agy("pre-invocation", base)).toBe("{}")
  })
})
