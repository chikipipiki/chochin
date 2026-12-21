// H1 (shell writes go through the edit check, including commands that commit and changes mixing told and untold
// records), H2 (Stop checks only the session's own files), I2 (first-write reminder without blocking), and agy's
// pre-shell answer.
import { mkdtempSync, renameSync, rmSync, utimesSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { changedSince, commandRoots } from "../../src/hooks/snapshot.ts"
import { changedComments } from "../../src/scan/comments.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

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

interface ClaudeOut {
  hookSpecificOutput?: {
    hookEventName?: string
    permissionDecision?: string
    permissionDecisionReason?: string
    additionalContext?: string
  }
  decision?: string
  reason?: string
}

const LONG = "// one\n// two\n// three\n"

class Session {
  readonly dir = stateDir()
  constructor(
    readonly r: RepoFixture,
    readonly session = "s1",
    readonly agent?: string,
  ) {}

  private base(): ClaudeHookInput {
    return { session_id: this.session, agent_id: this.agent, cwd: this.r.root }
  }

  private run(event: "pre-edit" | "pre-shell" | "post-read" | "stop", input: ClaudeHookInput): ClaudeOut {
    const raw = new ClaudeAdapter({ stateDir: this.dir, platform: "linux" }).handle(event, input)
    return raw ? (JSON.parse(raw) as ClaudeOut) : {}
  }

  edit(file: string, tool = "Edit"): ClaudeOut {
    return this.run("pre-edit", { ...this.base(), tool_name: tool, tool_input: { file_path: join(this.r.root, file) } })
  }

  read(file: string): ClaudeOut {
    return this.run("post-read", { ...this.base(), tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
  }

  preShell(command: string, id: string | null = "tu-1"): string {
    pastClockSlack()
    return new ClaudeAdapter({ stateDir: this.dir, platform: "linux" }).handle("pre-shell", {
      ...this.base(),
      tool_name: "Bash",
      tool_use_id: id ?? undefined,
      tool_input: { command },
    })
  }

  postShell(command: string, id: string | null = "tu-1"): ClaudeOut {
    return this.run("post-read", { ...this.base(), tool_name: "Bash", tool_use_id: id ?? undefined, tool_input: { command } })
  }

  /** Runs `command`'s effect (`act`) between its pre- and post-shell hooks. */
  shell(command: string, act: () => void, id: string | null = "tu-1"): ClaudeOut {
    expect(this.preShell(command, id)).toBe("")
    act()
    return this.postShell(command, id)
  }

  /** A Bash call run in the background as task `taskId`; `act` runs before its PostToolUse, as the command starts. */
  background(command: string, id: string, taskId: string, act: () => void = () => {}): ClaudeOut {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command, run_in_background: true } }
    expect(this.preShell(command, id)).toBe("")
    act()
    return this.run("post-read", { ...call, tool_response: { stdout: "", backgroundTaskId: taskId } })
  }

  stop(tasks?: unknown[]): ClaudeOut {
    const input: ClaudeHookInput = { session_id: this.session, cwd: this.r.root }
    if (tasks) input.background_tasks = tasks
    return this.run("stop", input)
  }

  state(key = this.agent ? `${this.session}\0${this.agent}` : this.session) {
    return new FileSessionStore(this.dir).read(key)
  }
}

describe("shell-change times (H1)", () => {
  it("reports listed files changed at or after the time, tracked or untracked, renamed or restamped, and nothing else", () => {
    const r = repo().write("src/clean.ts", "a\n").write("src/dirty.ts", "a\n").write("src/kept.ts", "k\n").commit()
    r.write("src/dirty.ts", "b\n").write("src/untracked.ts", "u\n").write("src/old-name.ts", "o\n")
    pastClockSlack()
    const at = Date.now()

    r.write("src/clean.ts", "changed\n")
    r.write("src/new.ts", "n\n")
    renameSync(join(r.root, "src/old-name.ts"), join(r.root, "src/new-name.ts"))
    utimesSync(join(r.root, "src/kept.ts"), new Date(2001, 1, 1), new Date(2001, 1, 1))
    r.write("ignored/x.ts", "x\n")
    r.remove("src/service.cs")

    // Dirty and untracked files the window left alone are not changed; a deleted file is not detected.
    expect(changedSince(r.root, at)).toEqual(["src/clean.ts", "src/kept.ts", "src/new-name.ts", "src/new.ts"])
  })

  it("compares a whole-second stamp with the time rounded down to its unit, a finer one exactly", () => {
    const at = 1_000_500
    const times = new Map<string, number>([
      ["same-second.ts", 1_000_000],
      ["earlier-second.ts", 999_000],
      ["fine-earlier.ts", 1_000_400.5],
      ["fine-within-slack.ts", 1_000_490.5],
      ["fine-after.ts", 1_000_600.25],
    ])
    expect(changedSince("unused", at, times)).toEqual(["fine-after.ts", "fine-within-slack.ts", "same-second.ts"])
    // A two-second stamp (FAT) is compared with the time rounded down to two seconds.
    expect(changedSince("unused", 1_001_500, new Map([["fat.ts", 1_000_000], ["fat-earlier.ts", 998_000]]))).toEqual([
      "fat.ts",
    ])
  })

  it("finds the opted-in repos of paths named in a command", () => {
    const a = repo()
    const b = repo()
    expect(commandRoots(`sed -i s/a/b/ ${join(b.root, "src/service.cs")} ./src/x`, a.root).sort()).toEqual(
      [a.root, b.root].sort(),
    )
    expect(commandRoots("echo hello && npm test", a.root)).toEqual([])
    expect(commandRoots("curl https://example.com/a/b", a.root)).toEqual([])
  })
})

describe("shell writes go through the edit check (H1, claude)", () => {
  it("blocks after a shell change with unseen records, naming the files, then marks them shown", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.shell("sed -i '' s/Delete/Remove/ src/service.cs", () =>
      r.write("src/service.cs", "class Service {\n  void RemoveAsync() {}\n}\n"),
    )
    expect(out.decision).toBe("block")
    const lines = (out.reason ?? "").split("\n")
    // It blocks because the agent has not seen these records: the lead says so.
    expect(lines[0]).toBe(
      "Records you haven't seen yet apply to src/service.cs, which changed while your shell command ran (full record: read the file path shown or run `chochin show <slug>`):",
    )
    expect(out.reason).toContain("a  [accepted]  Decision A")
    expect(out.reason).toContain("docs/chochin/adr/a.md")
    expect(out.reason).toContain("Follow the accepted records.")
    expect(out.reason).not.toContain("Edit paused once")
    expect(lines.at(-1)).toBe("If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.")

    // Shown: a later edit to the file is not paused, and the record isn't briefed on read.
    expect(s.edit("src/service.cs").hookSpecificOutput?.permissionDecision).toBeUndefined()
    expect(s.read("src/service.cs").hookSpecificOutput?.additionalContext ?? "").not.toContain("Decision A")
  })

  it("names a stale marker in a file the shell changed", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "deprecated", scope: ["nowhere/**"] }))
      .commit()
    const s = new Session(r)
    const out = s.shell("python fix.py", () => r.write("src/a.ts", "// ADR old: why\nx()\n"))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("stale marker src/a.ts:1 names old")
  })

  it("never blocks the shell call itself and drops the snapshot afterwards", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r)
    expect(s.preShell("touch src/x.ts")).toBe("")
    expect(Object.keys(s.state().shell ?? {})).toEqual(["tu-1"])
    r.write("src/x.ts", "x\n")
    s.postShell("touch src/x.ts")
    expect(s.state().shell).toBeUndefined()
  })

  it("does nothing without a snapshot: no tool_use_id, or no pre-shell", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r)
    expect(s.shell("echo > src/x.ts", () => r.write("src/x.ts", "x\n"), null)).toEqual({})
    expect(s.state().shell).toBeUndefined()
    r.write("src/y.ts", "y\n")
    expect(s.postShell("echo > src/y.ts", "tu-unknown")).toEqual({})
  })

  it("says nothing when the command changed no file", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    r.write("src/dirty.ts", "d\n")
    const s = new Session(r)
    expect(s.shell("npm test", () => {})).toEqual({})
  })

  it("keys snapshots by tool call, so parallel calls compare against their own", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/a/**"] }))
      .write("docs/chochin/adr/b.md", record({ scope: ["src/b/**"] }))
      .commit()
    const s = new Session(r)
    s.preShell("gen a", "tu-a")
    r.write("src/a/x.ts", "x\n")
    s.preShell("gen b", "tu-b")
    r.write("src/b/x.ts", "x\n")
    const b = s.postShell("gen b", "tu-b")
    expect(b.reason).toContain("apply to src/b/x.ts, which changed while your")
    const a = s.postShell("gen a", "tu-a")
    expect(a.reason).toContain("apply to src/a/x.ts, src/b/x.ts, which changed while your")
    expect(a.reason).toContain("a  [accepted]")
    expect(a.reason).not.toContain("b  [accepted]")
  })

  it("tells a record a command both changed and read as a change, not a read", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.shell("sed -i '' s/a/b/ src/service.cs && cat src/service.cs", () =>
      r.write("src/service.cs", "changed\n"),
    )
    expect(out.reason).toContain("Decision A")
    expect(out.hookSpecificOutput?.additionalContext ?? "").not.toContain("Decision A")
  })

  it("snapshots a repo named only by a path in the command", () => {
    const home = repo()
    const other = repo().write("docs/chochin/adr/o.md", record({ title: "Other" })).commit()
    const s = new Session(home)
    const out = s.shell(`sed -i '' s/a/b/ ${join(other.root, "src/service.cs")}`, () =>
      other.write("src/service.cs", "changed\n"),
    )
    expect(out.reason).toContain("Other")
  })

  it("keeps snapshots whose post-shell never came however old, and prunes only by count (16)", () => {
    const r = repo()
    const s = new Session(r)
    s.preShell("false", "tu-old")
    new FileSessionStore(s.dir).update("s1", (state) => {
      if (state.shell?.["tu-old"]) state.shell["tu-old"].at -= 16 * 60 * 1000
    })
    s.preShell("true", "tu-new")
    expect(Object.keys(s.state().shell ?? {}).sort()).toEqual(["tu-new", "tu-old"])
    for (let i = 0; i < 15; i++) s.preShell("true", `tu-${i}`)
    const kept = Object.keys(s.state().shell ?? {})
    expect(kept).toHaveLength(16)
    expect(kept).not.toContain("tu-old")
  })

  it("on a subagent, records changes in the session for Stop and shown records on the agent", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const s = new Session(r, "s1", "agent-7")
    s.shell("gen", () => r.write("src/gen.ts", LONG))
    expect(s.state("s1").files).toEqual({ [r.root]: ["src/gen.ts"] })
    expect(s.state().shown.some((k) => k.endsWith("\0a"))).toBe(true)
    expect(s.state("s1").shown).toEqual([])
  })
})

const context = (out: ClaudeOut): string => out.hookSpecificOutput?.additionalContext ?? ""

describe("a command that writes and commits is still checked", () => {
  it("changedSince counts a file written and committed after the time", () => {
    const r = repo().commit()
    pastClockSlack()
    const at = Date.now()
    r.write("src/service.cs", "class Svc {}\n").commit("x")
    expect(changedSince(r.root, at)).toEqual(["src/service.cs"])
  })

  it("post-shell tells the records for a file the command changed and committed", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    const out = s.shell("python fix.py && git commit -am x", () => {
      r.write("src/service.cs", "class Svc {}\n").commit("x")
    })
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
    expect(out.reason).toContain("Decision A")
    expect(s.state().files?.[r.root]).toEqual(["src/service.cs"])
  })

  it("Stop does the same for a background command that committed, told at the next tool call", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    s.background("gen && git commit -am gen", "tu-1", "bg1")
    r.write("src/service.cs", "class Svc {}\n").commit("gen")
    expect(s.stop([])).toEqual({})
    expect(s.state().files?.[r.root]).toEqual(["src/service.cs"])
    expect(context(s.shell("true", () => {}, "tu-2"))).toContain(
      "src/service.cs changed while your background shell command ran",
    )
  })

  it("a checkout or fast-forward counts the files it wrote, not the ones it deleted", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    r.git("checkout", "-q", "-b", "side")
    r.write("src/side.ts", "s\n").commit("side")
    r.git("checkout", "-q", "main")
    r.write("src/main2.ts", "m\n").commit("main2")
    const s = new Session(r)
    const out = s.shell("git checkout side", () => r.git("checkout", "-q", "side"), "tu-1")
    expect(out.reason).toContain("apply to src/side.ts, which changed while your shell command ran")
    expect(s.state().files?.[r.root]).toEqual(["src/side.ts"])

    r.git("checkout", "-q", "-b", "ahead")
    r.write("src/ahead.ts", "a\n").commit("ahead")
    r.git("checkout", "-q", "side")
    s.shell("git merge --ff-only ahead", () => r.git("merge", "-q", "--ff-only", "ahead"), "tu-2")
    expect(s.state().files?.[r.root]).toEqual(["src/side.ts", "src/ahead.ts"])
  })
})

describe("a mixed shell change keeps the other files' reminders", () => {
  function mixed(): { r: RepoFixture; s: Session } {
    const r = repo()
      .write("docs/chochin/adr/rec-a.md", record({ title: "Rule A", scope: ["src/a/**"] }))
      .write("docs/chochin/adr/rec-b.md", record({ title: "Rule B", scope: ["src/b/**"] }))
      .write("src/a/x.ts", "a\n")
      .write("src/b/y.ts", "b\n")
      .commit()
    const s = new Session(r)
    expect(context(s.read("src/b/y.ts"))).toContain("rec-b")
    return { r, s }
  }

  it("post-shell: the block names the unseen record, the context reminds the other file, no reminder twice", () => {
    const { r, s } = mixed()
    const out = s.shell("sed -i '' s/a/A/ src/a/x.ts src/b/y.ts", () => {
      r.write("src/a/x.ts", "A\n")
      r.write("src/b/y.ts", "B\n")
    })
    expect(out.reason).toContain("rec-a")
    expect(out.reason).not.toContain("rec-b")
    expect(context(out)).toContain("Writing src/b/y.ts: records in force: rec-b (Rule B).")
    expect(context(out)).not.toContain("Writing src/a/x.ts")
    // Both files' records were told: no pause and no reminder at a later edit.
    expect(s.edit("src/b/y.ts")).toEqual({})
    expect(s.edit("src/a/x.ts")).toEqual({})
  })

  it("Stop after a background command: queued, the reminder follows the message at the next tool call", () => {
    const { r, s } = mixed()
    s.background("fix", "tu-1", "bg1")
    r.write("src/a/x.ts", "A\n")
    r.write("src/b/y.ts", "B\n")
    expect(s.stop([])).toEqual({})
    const reason = context(s.shell("true", () => {}, "tu-2"))
    expect(reason).toContain("src/a/x.ts, src/b/y.ts changed while your background shell command ran")
    expect(reason.indexOf("changed while")).toBeLessThan(reason.indexOf("Writing src/b/y.ts"))
    expect(reason).toContain("rec-a")
    expect(reason).toContain("Writing src/b/y.ts: records in force: rec-b (Rule B).")
    expect(s.edit("src/b/y.ts")).toEqual({})
    expect(s.edit("src/a/x.ts")).toEqual({})
  })
})

describe("shell writes (H1, agy deferred)", () => {
  it("agy pre-shell leaves the command to the user's approval: {} when handled and when failing open", () => {
    const r = repo()
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const call = { conversationId: "c1", cwd: r.root, toolCall: { id: "x", name: "run_command", args: { CommandLine: "ls" } } }
    expect(agy.handle("pre-shell", call)).toBe("{}")
    expect(agy.handle("pre-shell", { conversationId: "c1", toolCall: { name: "view_file" } })).toBe("{}")
    expect(agy.noop("pre-shell")).toBe("{}")
    // pre-edit and stop keep their documented allow.
    expect(agy.noop("pre-edit")).toBe('{"decision":"allow"}')
  })

  const agy = (dir: string, event: "pre-shell" | "post-read" | "pre-invocation", input: AgyHookInput): string => {
    if (event === "pre-shell") pastClockSlack()
    return new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle(event, input)
  }

  it("leaves run_command to the user's approval ({}) and queues the shell-change message for the next PreInvocation", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    const call: AgyHookInput = {
      conversationId: "c1",
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { name: "run_command", args: { CommandLine: "sed -i s/a/b/ src/service.cs" } },
    }
    expect(agy(dir, "pre-shell", call)).toBe("{}")
    r.write("src/service.cs", "changed\n")
    expect(agy(dir, "post-read", call)).toBe("{}")
    const raw = agy(dir, "pre-invocation", { conversationId: "c1" })
    const text = (JSON.parse(raw) as { injectSteps: Array<{ systemMessage: { systemMessage: string } }> })
      .injectSteps[0].systemMessage.systemMessage
    // Queued for agy's next turn, not a block: it does not lead with why it blocks.
    expect(text).toContain("src/service.cs changed while your shell command ran; these records apply")
    expect(text).not.toContain("haven't seen yet")
    expect(text).toContain("a  [accepted]  Decision A")
    expect(agy(dir, "pre-invocation", { conversationId: "c1" })).toBe("{}")
  })

  it("pairs pre and post by toolCall.id when agy sends one", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    const dir = stateDir()
    const call = (command: string): AgyHookInput => ({
      conversationId: "c2",
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { id: "call-1", name: "run_command", args: { CommandLine: command } },
    })
    agy(dir, "pre-shell", call("first"))
    expect(Object.keys(new FileSessionStore(dir).read("c2").shell ?? {})).toEqual(["id:call-1"])
    r.write("src/x.ts", "x\n")
    agy(dir, "post-read", call("first"))
    expect(new FileSessionStore(dir).read("c2").shell).toBeUndefined()
  })
})

describe("Stop checks comments only in the session's own files (H2)", () => {
  it("skips another agent's long comment in a dirty tree, flags the session's own", () => {
    const r = repo()
    r.write("src/theirs.ts", LONG)
    const s = new Session(r)
    expect(s.stop()).toEqual({})

    s.edit("src/mine.ts")
    r.write("src/mine.ts", LONG)
    const out = s.stop()
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("src/mine.ts:1")
    expect(out.reason).not.toContain("src/theirs.ts")
  })

  it("counts shell-changed files as the session's", () => {
    const r = repo()
    const s = new Session(r)
    s.shell("cat > src/gen.ts <<EOF", () => r.write("src/gen.ts", LONG))
    expect(s.state().files).toEqual({ [r.root]: ["src/gen.ts"] })
    expect(s.stop().reason).toContain("src/gen.ts:1")
  })

  it("records a subagent's edits on the session", () => {
    const r = repo()
    const sub = new Session(r, "s1", "agent-1")
    sub.edit("src/sub.ts")
    r.write("src/sub.ts", LONG)
    const main = Object.assign(new Session(r), { dir: sub.dir })
    expect(main.stop().reason).toContain("src/sub.ts:1")
  })

  it("keeps lint repo-wide", () => {
    const r = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
    const out = new Session(r).stop()
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("lint found 1 error(s)")
  })

  it("changedComments looks only at the given files", () => {
    const r = repo().write("src/a.ts", LONG).write("src/b.ts", LONG)
    expect(changedComments(r.root, "HEAD", 0).map((b) => b.file).sort()).toEqual(["src/a.ts", "src/b.ts"])
    expect(changedComments(r.root, "HEAD", 0, ["src/b.ts"]).map((b) => b.file)).toEqual(["src/b.ts"])
  })
})

describe("first-write reminder (I2)", () => {
  it("adds the records in force to the first write after a read, without a permission decision", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
      .write("docs/chochin/adr/q.md", record({ status: "undecided", title: "Open Q", scope: ["src/**"] }))
    const s = new Session(r)
    s.read("src/service.cs")
    const first = s.edit("src/service.cs")
    expect(first.hookSpecificOutput).toEqual({
      hookEventName: "PreToolUse",
      additionalContext: expect.stringMatching(/^Writing src\/service\.cs: records in force: /),
    })
    expect(first.hookSpecificOutput?.additionalContext).toContain("a (Decision A)")
    expect(first.hookSpecificOutput?.additionalContext).toContain("q (Open Q; undecided)")
    expect(s.edit("src/service.cs")).toEqual({})
  })

  it("gives no reminder on the retry after a pause", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const s = new Session(r)
    expect(s.edit("src/service.cs").hookSpecificOutput?.permissionDecision).toBe("deny")
    expect(s.edit("src/service.cs")).toEqual({})
  })

  it("says nothing for a file no record covers", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["lib/**"] }))
    expect(new Session(r).edit("src/service.cs")).toEqual({})
  })

  it("reminds per agent", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
    const main = new Session(r)
    main.read("src/service.cs")
    expect(main.edit("src/service.cs").hookSpecificOutput?.additionalContext).toContain("Decision A")
    const sub = Object.assign(new Session(r, "s1", "agent-2"), { dir: main.dir })
    sub.read("src/service.cs")
    expect(sub.edit("src/service.cs").hookSpecificOutput?.additionalContext).toContain("Decision A")
  })

  it("reminds in the post-shell message when the records were already shown", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Session(r)
    s.read("src/service.cs")
    const out = s.shell("sed -i '' s/a/b/ src/service.cs", () => r.write("src/service.cs", "changed\n"))
    expect(out.decision).toBeUndefined()
    expect(out.hookSpecificOutput?.additionalContext).toBe("Writing src/service.cs: records in force: a (Decision A).")
    expect(s.shell("sed again", () => r.write("src/service.cs", "changed twice\n"), "tu-2")).toEqual({})
  })

  it("queues the reminder on agy and allows the write", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
    const dir = stateDir()
    const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
    const base = { conversationId: "c3", workspacePaths: [r.root] }
    agy.handle("post-read", { ...base, toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } } })
    agy.handle("pre-invocation", base)
    const out = agy.handle("pre-edit", {
      ...base,
      toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
    })
    expect(JSON.parse(out)).toEqual({ decision: "allow" })
    expect(agy.handle("pre-invocation", base)).toContain("Writing src/service.cs: records in force: a (Decision A).")
  })

  it("agy counts the records named earlier too", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
      .write("docs/chochin/adr/b.md", record({ title: "Rule B", scope: ["src/b/**"] }))
      .write("src/f.ts", "f\n")
      .write("src/b/x.ts", "x\n")
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c4", workspacePaths: [r.root] }
    const write = (rel: string): string => {
      agy.handle("post-read", { ...base, toolCall: { name: "read_file", args: { Path: join(r.root, rel) } } })
      agy.handle("pre-invocation", base)
      agy.handle("pre-edit", { ...base, toolCall: { name: "edit_file", args: { Path: join(r.root, rel) } } })
      return agy.handle("pre-invocation", base)
    }
    expect(write("src/f.ts")).toContain("Writing src/f.ts: records in force: a (Decision A).")
    expect(write("src/b/x.ts")).toContain("Writing src/b/x.ts: records in force: b (Rule B) (+1 named earlier).")
  })
})

describe("first-write reminder names each record once per agent", () => {
  const files = Array.from({ length: 10 }, (_, i) => `src/f${i}.ts`)
  const withFiles = (r: RepoFixture): RepoFixture => {
    files.forEach((f) => r.write(f, "x\n"))
    return r
  }

  it("gives ten files under one record one line", () => {
    const r = withFiles(repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })))
    const s = new Session(r)
    s.read("src/f0.ts")
    const outs = files.map((f) => s.edit(f))
    expect(outs[0].hookSpecificOutput?.additionalContext).toBe("Writing src/f0.ts: records in force: a (Decision A).")
    expect(outs.slice(1)).toEqual(Array(9).fill({}))
    // Every file's write key is marked: nothing is computed again for them.
    expect(files.map((f) => s.edit(f))).toEqual(Array(10).fill({}))
  })

  it("names only the new record on a later file, counting those named earlier; a file with none new gets no line", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
      .write("docs/chochin/adr/b.md", record({ title: "Rule B", scope: ["src/b/**"] }))
      .write("src/f.ts", "f\n")
      .write("src/b/x.ts", "x\n")
      .write("src/b/y.ts", "y\n")
    const s = new Session(r)
    s.read("src/b/x.ts")
    expect(s.edit("src/f.ts").hookSpecificOutput?.additionalContext).toBe("Writing src/f.ts: records in force: a (Decision A).")
    // a applies too: the count keeps the short list from reading as all that applies.
    expect(s.edit("src/b/x.ts").hookSpecificOutput?.additionalContext).toBe(
      "Writing src/b/x.ts: records in force: b (Rule B) (+1 named earlier).",
    )
    expect(s.edit("src/b/y.ts")).toEqual({})
  })

  it("names the record again after compaction", () => {
    const r = withFiles(repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })))
    const s = new Session(r)
    s.read("src/f0.ts")
    expect(s.edit("src/f0.ts").hookSpecificOutput?.additionalContext).toContain("a (Decision A)")
    expect(s.edit("src/f1.ts")).toEqual({})
    new ClaudeAdapter({ stateDir: s.dir, platform: "linux" }).handle("session-start", { session_id: s.session, cwd: r.root, source: "compact" })
    s.read("src/f2.ts")
    expect(s.edit("src/f2.ts").hookSpecificOutput?.additionalContext).toBe("Writing src/f2.ts: records in force: a (Decision A).")
    expect(s.edit("src/f3.ts")).toEqual({})
  })

  it("names the record once when one shell command changes several files under it", () => {
    const r = withFiles(repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" }))).commit()
    const s = new Session(r)
    s.read("src/f0.ts")
    const out = s.shell("sed -i '' s/x/y/ src/f1.ts src/f2.ts src/f3.ts", () =>
      ["src/f1.ts", "src/f2.ts", "src/f3.ts"].forEach((f) => r.write(f, "y\n")),
    )
    expect(out.hookSpecificOutput?.additionalContext).toBe("Writing src/f1.ts: records in force: a (Decision A).")
    expect(s.edit("src/f2.ts")).toEqual({})
    expect(s.edit("src/f4.ts")).toEqual({})
  })

  it("names the record once on agy, across reminders queued before one flush and after it", () => {
    const r = withFiles(repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })))
    const agy = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH })
    const base = { conversationId: "c-named", workspacePaths: [r.root] }
    const edit = (f: string): unknown =>
      JSON.parse(agy.handle("pre-edit", { ...base, toolCall: { name: "edit_file", args: { Path: join(r.root, f) } } }))
    agy.handle("post-read", { ...base, toolCall: { name: "read_file", args: { Path: join(r.root, "src/f0.ts") } } })
    agy.handle("pre-invocation", base)
    // Three reminders queue before the next turn: the flush names the record once.
    expect([edit("src/f0.ts"), edit("src/f1.ts"), edit("src/f2.ts")]).toEqual(Array(3).fill({ decision: "allow" }))
    const flushed = agy.handle("pre-invocation", base)
    expect(flushed.match(/records in force/g)).toHaveLength(1)
    expect(flushed).toContain("Writing src/f0.ts: records in force: a (Decision A).")
    expect(edit("src/f3.ts")).toEqual({ decision: "allow" })
    expect(agy.handle("pre-invocation", base)).not.toContain("records in force")
  })
})
