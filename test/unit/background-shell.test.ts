// G3: a shell command run in the background is compared at the first Stop after it ends (Claude).
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ClaudeAdapter, runningTaskIds, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { claudeContext } from "../../src/hooks/adapters/claude.ts"
import { createDefaultHookEngine } from "../../src/hooks/engine.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

interface Out {
  decision?: string
  reason?: string
  hookSpecificOutput?: { additionalContext?: string; permissionDecision?: string }
}

const LONG = "// one\n// two\n// three\nx()\n"
const running = (id: string): Record<string, unknown> => ({ id, type: "shell", status: "running", command: "gen" })

class Session {
  readonly dir = stateDir()
  constructor(
    readonly r: RepoFixture,
    readonly agent?: string,
  ) {}

  private run(event: "pre-shell" | "post-read" | "pre-edit" | "stop", input: ClaudeHookInput): Out {
    if (event === "pre-shell") pastClockSlack()
    const raw = new ClaudeAdapter({ stateDir: this.dir, platform: "linux" }).handle(event, input)
    return raw ? (JSON.parse(raw) as Out) : {}
  }

  private base(agent = this.agent): ClaudeHookInput {
    return { session_id: "s1", agent_id: agent, cwd: this.r.root }
  }

  /** A Bash call with `run_in_background: true`; `act` runs before its PostToolUse, as the command would start. */
  background(command: string, id: string, taskId: string | null, act: () => void = () => {}): Out {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command, run_in_background: true } }
    this.run("pre-shell", call)
    act()
    const response = taskId ? { stdout: "", stderr: "", interrupted: false, backgroundTaskId: taskId } : {}
    return this.run("post-read", { ...call, tool_response: response })
  }

  /**
   * A foreground Bash call (no `run_in_background`) that Claude Code moved to the background itself, answered with
   * `response` (a `backgroundTaskId` plus `timedOutAfterMs` or `backgroundedToDeliverMessage`).
   */
  autoBackground(command: string, id: string, response: Record<string, unknown>, act: () => void = () => {}): Out {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command } }
    this.run("pre-shell", call)
    act()
    return this.run("post-read", { ...call, tool_response: response })
  }

  foreground(command: string, id: string, act: () => void): Out {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command } }
    this.run("pre-shell", call)
    act()
    return this.run("post-read", call)
  }

  read(file: string): Out {
    return this.run("post-read", { ...this.base(), tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
  }

  edit(file: string): Out {
    return this.run("pre-edit", { ...this.base(), tool_name: "Edit", tool_input: { file_path: join(this.r.root, file) } })
  }

  stop(tasks?: unknown[], active = false): Out {
    const input: ClaudeHookInput = { session_id: "s1", cwd: this.r.root, stop_hook_active: active }
    if (tasks) input.background_tasks = tasks
    return this.run("stop", input)
  }

  state(key = "s1") {
    return new FileSessionStore(this.dir).read(key)
  }
}

describe("background shell commands are checked at Stop (G3)", () => {
  it("keeps the snapshot under the task id instead of comparing at PostToolUse", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.background("npm run gen", "tu-1", "bg1", () => r.write("src/gen.ts", "x\n"))
    expect(out.decision).toBeUndefined()
    expect(s.state().shell).toBeUndefined()
    expect(Object.keys(s.state().background ?? {})).toEqual(["bg1"])
  })

  it.each<[string, Record<string, unknown>]>([
    ["past its timeout", { stdout: "", backgroundTaskId: "bX", timedOutAfterMs: 120000 }],
    ["to deliver a message", { stdout: "", backgroundTaskId: "bX", backgroundedToDeliverMessage: true }],
  ])("defers a foreground call Claude Code moved to the background %s, like run_in_background", (_, response) => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    expect(s.autoBackground("npm run long", "tu-1", response)).toEqual({})
    expect(s.state().shell).toBeUndefined()
    expect(Object.keys(s.state().background ?? {})).toEqual(["bX"])

    // The command writes after its PostToolUse; the first Stop after it ends checks the file, then tells the change.
    r.write("src/a.ts", LONG)
    const out = s.stop([])
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("src/a.ts:1")
    expect(out.reason).toContain("src/a.ts changed while your background shell command ran")
    expect(out.reason).toContain("a  [accepted]  Decision A")
    expect(s.state().files?.[r.root]).toEqual(["src/a.ts"])
  })

  it("compares a failed call at once even with a backgroundTaskId", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const call = { session_id: "s1", cwd: r.root, tool_name: "Bash", tool_use_id: "tu-1", tool_input: { command: "gen" } }
    pastClockSlack()
    new ClaudeAdapter({ stateDir: s.dir, platform: "linux" }).handle("pre-shell", call)
    r.write("src/a.ts", "x\n")
    const raw = new ClaudeAdapter({ stateDir: s.dir, platform: "linux" }).handle("post-failure", {
      ...call,
      tool_response: { backgroundTaskId: "bX", timedOutAfterMs: 120000 },
    })
    expect(raw).toContain("src/a.ts changed while your shell command ran")
    expect(s.state().background).toBeUndefined()
  })

  it("waits while the task is listed as running, then passes with the change queued for the next tool call", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    s.background("npm run gen", "tu-1", "bg1")
    r.write("src/gen.ts", "x\n")
    expect(s.stop([running("bg1")])).toEqual({})
    expect(Object.keys(s.state().background ?? {})).toEqual(["bg1"])

    // No check line: the change alone does not block (a forced turn to tell it would save nothing).
    expect(s.stop([])).toEqual({})
    expect(s.state().background).toBeUndefined()
    expect(s.state().files?.[r.root]).toEqual(["src/gen.ts"])

    const next = s.foreground("true", "tu-2", () => {}).hookSpecificOutput?.additionalContext ?? ""
    const lines = next.split("\n")
    expect(lines[0]).toBe(
      "src/gen.ts changed while your background shell command ran; these records apply (open `<slug>.md` or run `chochin show <slug>` only if you need the full record):",
    )
    expect(next).toContain("a  [accepted]  Decision A")
    expect(lines.at(-1)).toBe("If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.")
    expect(s.stop([])).toEqual({})
    // Shown: no pause on a later edit.
    expect(s.edit("src/gen.ts").hookSpecificOutput?.permissionDecision).toBeUndefined()
  })

  it("compares a task that is listed but no longer running", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    s.background("gen a", "tu-1", "bg1")
    r.write("src/a.ts", "x\n")
    expect(s.stop([{ ...running("bg1"), status: "completed" }])).toEqual({})
    expect(s.state().background).toBeUndefined()
    const next = s.foreground("true", "tu-2", () => {}).hookSpecificOutput?.additionalContext
    expect(next).toContain("src/a.ts changed while your background")
  })

  it("keeps a task when the Stop input has no background_tasks (unknown), and compares it once a list leaves it out", () => {
    const t = new Session(repo().write("docs/chochin/adr/a.md", record()).commit())
    t.background("gen", "tu-1", "bg1")
    // Still running, but the field is missing: nothing is compared or dropped.
    expect(t.stop()).toEqual({})
    expect(Object.keys(t.state().background ?? {})).toEqual(["bg1"])
    t.r.write("src/b.ts", "x\n")
    expect(t.stop([])).toEqual({})
    expect(t.state().files?.[t.r.root]).toEqual(["src/b.ts"])
    expect(t.state().pending.map((p) => p.data.label)).toContain("src/b.ts")
  })

  it("a task that ends before a continuation Stop is noted at once and its message queued for the next read", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A", scope: ["src/**"] }))
      .write("docs/chochin/adr/l.md", record({ title: "Decision L", scope: ["lib/**"] }))
      .write("lib/x.ts", "x\n")
      .commit()
    const s = new Session(r)
    s.background("gen", "tu-1", "bg1")
    s.edit("src/a.ts")
    s.edit("src/a.ts")
    r.write("src/a.ts", LONG)
    // Stop 1 lists the task as running and blocks on the comment.
    expect(s.stop([running("bg1")]).reason).toContain("comment(s) longer than")
    // The task writes lib/c.ts and ends; the continuation's Stop does not block again, but notes the file.
    r.write("lib/c.ts", "y\n")
    expect(s.stop([], true)).toEqual({})
    expect(s.state().background).toBeUndefined()
    expect(s.state().files?.[r.root]).toContain("lib/c.ts")
    // The message comes with the next read, not a turn later at Stop.
    const next = s.read("lib/x.ts").hookSpecificOutput?.additionalContext ?? ""
    expect(next).toMatch(/lib\/c\.ts.* changed while your background shell command ran/)
    expect(next).toContain("Decision L")
    expect(s.stop([])).toEqual({})
  })

  it("adds the changed files to the session's own, so the same Stop checks their comments", () => {
    const r = repo().commit()
    const s = new Session(r)
    s.background("gen", "tu-1", "bg1")
    r.write("src/gen.ts", LONG)
    // Same attribution limit as a foreground command: any change in the window counts as the session's.
    r.write("src/theirs.ts", "x\n")
    const out = s.stop([])
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("comment(s) longer than")
    expect(out.reason).toContain("src/gen.ts")
    expect(s.state().files?.[r.root]).toEqual(["src/gen.ts", "src/theirs.ts"])
  })

  it("puts the checks' lines before the shell message, under one budget; records that don't fit wait in the queue", () => {
    const decision = `Decide it ${"with many words ".repeat(20)}now.`
    const r = repo()
    for (let i = 0; i < 40; i++) r.write(`docs/chochin/adr/r${i}.md`, record({ title: `Record ${i}`, decision }))
    r.commit()
    const s = new Session(r)
    s.background("gen", "tu-1", "bg1")
    r.write("src/gen.ts", LONG)
    const out = s.stop([])
    const reason = out.reason ?? ""
    // One forced turn: the comment line comes first, the shell message fills what is left.
    expect(reason).toMatch(/^1 comment\(s\) longer than/)
    expect(reason).toContain("src/gen.ts changed while your background shell command ran")
    expect(reason.indexOf("comment(s) longer than")).toBeLessThan(reason.indexOf("changed while your background"))
    expect(reason.length).toBeLessThanOrEqual(9000)
    expect(s.state().flagged.length).toBe(1)
    // What did not fit waits in the queue, unmarked, and the next read flushes it.
    const told = Array.from({ length: 40 }, (_, i) => i).filter((i) => reason.includes(`Record ${i} `))
    expect(told.length).toBeGreaterThan(0)
    expect(told.length).toBeLessThan(40)
    expect(s.state().pending.length).toBe(40 - told.length)
    const next = s.foreground("true", "tu-2", () => {}).hookSpecificOutput?.additionalContext ?? ""
    const later = Array.from({ length: 40 }, (_, i) => i).filter((i) => next.includes(`Record ${i} `))
    expect(later.length).toBeGreaterThan(0)
    expect(later.some((i) => told.includes(i))).toBe(false)
    // The comment was told once: the next Stop has nothing to block on.
    expect(s.stop([])).toEqual({})
  })

  it("keeps foreground commands as they were: compared at PostToolUse", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.foreground("gen", "tu-1", () => r.write("src/gen.ts", "x\n"))
    expect(out.reason).toContain("apply to src/gen.ts, which changed while your shell command ran")
    expect(s.state().background).toBeUndefined()
  })

  it("falls back to comparing at once when a background call returns no task id", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.background("gen", "tu-1", null, () => r.write("src/gen.ts", "x\n"))
    expect(out.reason).toContain("apply to src/gen.ts, which changed while your shell command ran")
    expect(s.state().background).toBeUndefined()
  })

  it("keeps a subagent's background snapshot in the session, for the main agent's Stop", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r, "sub-1")
    s.background("gen", "tu-1", "bg1")
    expect(s.state("s1\0sub-1").shell).toBeUndefined()
    expect(Object.keys(s.state().background ?? {})).toEqual(["bg1"])
    r.write("src/gen.ts", "x\n")
    expect(s.stop([])).toEqual({})
    expect(s.state().pending.map((p) => p.data.label)).toContain("src/gen.ts")
  })

  it("drops background snapshots after a day, even while listed as running", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r)
    // Only the expired task's snapshot predates the change: if it were compared, a Stop would name src/gen.ts.
    s.background("watch", "tu-1", "bg-old")
    r.write("src/gen.ts", "x\n")
    s.background("watch", "tu-2", "bg-new")
    const store = new FileSessionStore(s.dir)
    store.update("s1", (state) => {
      if (state.background?.["bg-old"]) state.background["bg-old"].at -= 25 * 60 * 60 * 1000
    })
    expect(s.stop([running("bg-old"), running("bg-new")])).toEqual({})
    expect(Object.keys(s.state().background ?? {})).toEqual(["bg-new"])
    // Both tasks end: only bg-new is compared, and it saw no change.
    expect(s.stop([]).reason ?? "").not.toContain("src/gen.ts")
    expect(s.state().background).toBeUndefined()
  })

  it("compares nothing when the harness reports no background tasks (agy)", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r)
    s.background("gen", "tu-1", "bg1")
    r.write("src/gen.ts", "x\n")
    const engine = createDefaultHookEngine(new FileSessionStore(s.dir))
    const ctx = { ...claudeContext(), harness: "agy" as const, delivery: "deferred" as const }
    engine.onStop({ scope: { agentKey: "s1", sessionKey: "s1" }, workspaceDirs: [r.root] }, ctx)
    expect(Object.keys(s.state().background ?? {})).toEqual(["bg1"])
  })

  it("drops an expired background task absent from running without comparing or noting its files", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r)
    s.background("watch", "tu-1", "bg-expired")
    r.write("src/expired.ts", "x\n")
    const store = new FileSessionStore(s.dir)
    store.update("s1", (state) => {
      if (state.background?.["bg-expired"]) state.background["bg-expired"].at -= 25 * 60 * 60 * 1000
    })
    expect(s.stop([])).toEqual({})
    expect(s.state().background).toBeUndefined()
    expect(s.state().files?.[r.root]).toBeUndefined()
    expect(s.state().pending).toEqual([])
  })

  it("clears lastStopBlock when a background task writes a non-mass-change file, and keeps it on zero files or mass change", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    const s = new Session(r)
    const store = new FileSessionStore(s.dir)
    const keyedStop = (): Out => {
      const raw = new ClaudeAdapter({ stateDir: s.dir, platform: "linux" }).handle("stop", {
        session_id: "s1",
        cwd: r.root,
        prompt_id: "p1",
        background_tasks: [],
      })
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    // First keyed Stop blocks on broken ADR scope and sets lastStopBlock.
    expect(keyedStop().decision).toBe("block")
    const sig = store.read("s1").lastStopBlock
    expect(sig).toBeTruthy()

    // Background task with zero changed files keeps lastStopBlock.
    s.background("noop", "tu-1", "bg-zero")
    expect(keyedStop()).toEqual({})
    expect(store.read("s1").lastStopBlock).toBe(sig)

    // Background task with a mass change (> default 30 files) keeps lastStopBlock.
    s.background("bulk", "tu-2", "bg-mass")
    for (let i = 0; i < 35; i++) r.write(`src/m${i}.ts`, "x\n")
    expect(keyedStop()).toEqual({})
    expect(store.read("s1").lastStopBlock).toBe(sig)

    // Background task with a single changed file clears lastStopBlock so Stop re-checks on the same turn key.
    s.background("gen", "tu-3", "bg-one")
    pastClockSlack()
    r.write("src/one.ts", "x\n")
    expect(keyedStop().decision).toBe("block")
  })
})

describe("runningTaskIds", () => {
  it("lists the ids of running tasks only", () => {
    expect(
      runningTaskIds([
        running("a"),
        { id: "b", type: "shell", status: "completed" },
        { id: "c", type: "subagent", status: "running" },
        null,
        "x",
      ]),
    ).toEqual(["a", "c"])
    expect(runningTaskIds(undefined)).toBeUndefined()
    expect(runningTaskIds([])).toEqual([])
  })
})
