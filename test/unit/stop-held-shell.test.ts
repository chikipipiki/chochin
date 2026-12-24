// A shell call whose post hook never came (the user cancelled it) is compared at the agent's next Stop, as the review's
// `c-interrupt.mjs` drives it; a harness that says work is still running (agy `fullyIdle: false`) keeps it held.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const LONG = "// one\n// two\n// three\nexport const c = 2\n"

function libRepo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
    .write("lib/c.ts", "export const c = 1\n")
    .write("docs/chochin/adr/rec-lib.md", record({ title: "Rec Lib", scope: ["lib/**"] }))
    .commit()
}

interface Out {
  decision?: string
  reason?: string
  hookSpecificOutput?: { permissionDecision?: string; additionalContext?: string }
}

describe("a cancelled shell call (no post hook) on Claude Code", () => {
  it("is compared at the next Stop: its file's comments checked first, then the shell-change message", () => {
    const r = libRepo()
    const dir = stateDir()
    const run = (event: "pre-shell" | "post-read" | "pre-edit" | "stop", input: ClaudeHookInput): Out => {
      const raw = new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    const base = { session_id: "s", cwd: r.root }
    const bash = (id: string, command: string) => ({ ...base, tool_name: "Bash", tool_use_id: id, tool_input: { command } })

    run("pre-shell", bash("t1", "npx codemod --write lib"))
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    pastClockSlack()
    // The user pressed Esc: no PostToolUse. Next turn, an unrelated call.
    run("pre-shell", bash("t2", "ls"))
    expect(run("post-read", { ...bash("t2", "ls"), tool_response: { stdout: "lib\n" } })).toEqual({})

    const stop = run("stop", { ...base, background_tasks: [] })
    expect(stop.decision).toBe("block")
    expect(stop.reason).toContain("lib/c.ts changed while your shell command ran")
    expect(stop.reason).not.toContain("background")
    expect(stop.reason).toContain("Rec Lib")
    expect(stop.reason).toContain("lib/c.ts:1")
    expect(stop.reason).toMatch(/^1 comment\(s\) longer than/)
    expect(stop.reason?.indexOf("lib/c.ts:1")).toBeLessThan(stop.reason?.indexOf("changed while your shell command ran") ?? 0)
    expect(new FileSessionStore(dir).read("s").shell).toBeUndefined()
    // Told: no pause on a later edit, and the same Stop is not repeated.
    expect(run("pre-edit", { ...base, tool_name: "Edit", tool_input: { file_path: join(r.root, "lib/c.ts") } })
      .hookSpecificOutput?.permissionDecision).toBeUndefined()
  })
})

describe("a cancelled shell call whose change gives the checks nothing to say", () => {
  it("does not block the Stop: the message is queued for the next tool call, and the file is still the session's", () => {
    const r = libRepo()
    const dir = stateDir()
    const run = (event: "pre-shell" | "post-read" | "stop", input: ClaudeHookInput): Out => {
      const raw = new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    const base = { session_id: "s", cwd: r.root }
    const bash = (id: string, command: string) => ({ ...base, tool_name: "Bash", tool_use_id: id, tool_input: { command } })
    run("pre-shell", bash("t1", "npx codemod --write lib"))
    pastClockSlack()
    r.write("lib/c.ts", "export const c = 2\n")

    expect(run("stop", { ...base, background_tasks: [] })).toEqual({})
    expect(new FileSessionStore(dir).read("s").files?.[r.root]).toEqual(["lib/c.ts"])
    pastClockSlack()
    run("pre-shell", bash("t2", "ls"))
    const next = run("post-read", { ...bash("t2", "ls"), tool_response: { stdout: "lib\n" } })
    expect(next.decision).toBeUndefined()
    expect(next.hookSpecificOutput?.additionalContext).toContain("lib/c.ts changed while your shell command ran")
    expect(next.hookSpecificOutput?.additionalContext).toContain("Rec Lib")
  })

  it("a compaction between the Stop and the next tool call keeps the queued message: it was never shown", () => {
    const r = libRepo().write("other/b.ts", "x\n").commit()
    const dir = stateDir()
    const run = (event: "pre-shell" | "post-read" | "pre-edit" | "stop" | "session-start", input: ClaudeHookInput): Out => {
      const raw = new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    const base = { session_id: "s", cwd: r.root }
    run("pre-shell", { ...base, tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "python3 gen.py" } })
    pastClockSlack()
    r.write("lib/c.ts", "export const c = 2\n")

    expect(run("stop", { ...base, background_tasks: [] })).toEqual({})
    run("session-start", { ...base, source: "compact" })
    const next = run("post-read", { ...base, tool_name: "Read", tool_input: { file_path: join(r.root, "other/b.ts") } })
    expect(next.hookSpecificOutput?.additionalContext).toContain("lib/c.ts changed while your shell command ran")
    expect(next.hookSpecificOutput?.additionalContext).toContain("Rec Lib")
  })
})

describe("a cancelled shell call on Claude Code, with something between the cancel and the Stop", () => {
  // The review's `a-held-call.mjs` variants: the control blocks; a compaction or a late Stop must not lose the call.
  function cancelled(between: (run: (event: "session-start" | "stop", input: ClaudeHookInput) => Out, dir: string) => void): Out {
    const r = libRepo()
    const dir = stateDir()
    const run = (event: "pre-shell" | "session-start" | "stop", input: ClaudeHookInput): Out => {
      const raw = new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    const base = { session_id: "s", cwd: r.root }
    run("pre-shell", { ...base, tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "npx codemod --write lib" } })
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    pastClockSlack()
    between(run, dir)
    return run("stop", { ...base, background_tasks: [] })
  }
  const blocksLikeTheControl = (stop: Out): void => {
    expect(stop.decision).toBe("block")
    expect(stop.reason).toContain("lib/c.ts changed while your shell command ran")
    expect(stop.reason).toContain("Rec Lib")
    expect(stop.reason).toContain("lib/c.ts:1")
  }

  it("a compaction in between keeps the held call", () => {
    blocksLikeTheControl(cancelled((run, dir) => {
      const r = new FileSessionStore(dir).read("s")
      expect(Object.keys(r.shell ?? {})).toEqual(["t1"])
      run("session-start", { session_id: "s", cwd: process.cwd(), source: "compact" })
    }))
  })

  it("a Stop 16 minutes after the call started still compares it", () => {
    const later = Date.now() + 16 * 60 * 1000
    const clock = vi.spyOn(Date, "now")
    cleanups.push(() => clock.mockRestore())
    blocksLikeTheControl(cancelled(() => clock.mockReturnValue(later)))
  })

  it("a subagent's cut-off call is not compared at the main agent's Stop (known limit)", () => {
    const r = libRepo()
    const dir = stateDir()
    const claude = (event: "pre-shell" | "stop", input: ClaudeHookInput): string =>
      new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
    claude("pre-shell", {
      session_id: "s",
      agent_id: "a1",
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "t1",
      tool_input: { command: "npx codemod --write lib" },
    })
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    expect(claude("stop", { session_id: "s", cwd: r.root, background_tasks: [] })).toBe("")
  })
})

describe("a Monitor command on Claude Code", () => {
  // The review's `d-monitor-held.mjs`: no post hook ever runs for Monitor, so with `Monitor` in the PreToolUse matcher
  // the hook gets `tool_name: "Monitor"`, and the adapter keeps no start time to compare at Stop.
  it("stores no start time, so another writer's change is not told at Stop", () => {
    const r = libRepo()
    const dir = stateDir()
    const run = (event: "pre-shell" | "stop", input: ClaudeHookInput): string =>
      new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
    const base = { session_id: "s", cwd: r.root }
    const monitor = { ...base, tool_name: "Monitor", tool_use_id: "m1", tool_input: { command: "gh run watch 123" } }
    expect(run("pre-shell", monitor)).toBe("")
    expect(new FileSessionStore(dir).read("s").shell).toBeUndefined()
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    expect(run("stop", { ...base, prompt_id: "p1", background_tasks: [] })).toBe("")
  })
})

describe("a shell call auto mode denied on Claude Code (PermissionDenied)", () => {
  // The command never ran: its start time is dropped uncompared, so a change made meanwhile (another session's) is not
  // charged to it at Stop. A denial at the permission dialog sends no event and stays compared at Stop (above).
  const setup = () => {
    const r = libRepo()
    const dir = stateDir()
    const run = (event: "pre-shell" | "shell-denied" | "stop", input: ClaudeHookInput): string =>
      new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
    const base = { session_id: "s", cwd: r.root }
    const bash = (id: string) => ({ ...base, tool_name: "Bash", tool_use_id: id, tool_input: { command: "rm -rf lib/build" } })
    return { r, dir, run, base, bash }
  }

  it("drops the held start time: nothing is told at Stop", () => {
    const { r, dir, run, base, bash } = setup()
    run("pre-shell", bash("t1"))
    expect(Object.keys(new FileSessionStore(dir).read("s").shell ?? {})).toEqual(["t1"])
    expect(run("shell-denied", { ...bash("t1"), reason: "[Irreversible Local Destruction]" })).toBe("")
    expect(new FileSessionStore(dir).read("s").shell).toBeUndefined()
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    expect(run("stop", { ...base, prompt_id: "p1", background_tasks: [] })).toBe("")
  })

  it("drops only that call's time; another held call is still compared at Stop", () => {
    const { r, dir, run, base, bash } = setup()
    run("pre-shell", bash("t1"))
    run("pre-shell", bash("t2"))
    run("shell-denied", { ...bash("t2"), reason: "[Destructive or Unwanted Actions]" })
    expect(Object.keys(new FileSessionStore(dir).read("s").shell ?? {})).toEqual(["t1"])
    // No tool_use_id, or one never held: nothing changes.
    expect(run("shell-denied", { ...base, tool_name: "Bash" })).toBe("")
    expect(run("shell-denied", bash("t9"))).toBe("")
    expect(Object.keys(new FileSessionStore(dir).read("s").shell ?? {})).toEqual(["t1"])
    pastClockSlack()
    r.write("lib/c.ts", LONG)
    const stop = JSON.parse(run("stop", { ...base, prompt_id: "p1", background_tasks: [] })) as Out
    expect(stop.decision).toBe("block")
    expect(stop.reason).toContain("lib/c.ts changed while your shell command ran")
  })

  it("agy has no such event: shell-denied is a no-op there and the held call stays", () => {
    const { r, dir } = setup()
    const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
    const base = { conversationId: "c", workspacePaths: [r.root], cwd: r.root }
    const toolCall = { id: "d1", name: "run_command", args: { CommandLine: "rm -rf lib/build" } }
    agy.handle("pre-shell", { ...base, toolCall })
    expect(agy.handle("shell-denied", { ...base, toolCall })).toBe("{}")
    expect(Object.keys(new FileSessionStore(dir).read("c").shell ?? {})).toEqual(["id:d1"])
  })
})

describe("held foreground calls on agy", () => {
  const agy = (dir: string, event: "pre-shell" | "stop" | "pre-invocation", input: AgyHookInput): Record<string, unknown> =>
    JSON.parse(new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle(event, input)) as Record<string, unknown>

  it("are kept while fullyIdle is false (the command may still run), and compared at an idle Stop, told next turn", () => {
    const r = libRepo()
    const dir = stateDir()
    const base = { conversationId: "c", workspacePaths: [r.root], cwd: r.root }
    agy(dir, "pre-shell", { ...base, toolCall: { id: "d1", name: "run_command", args: { CommandLine: "npm run dev", IsDaemon: true } } })
    pastClockSlack()
    r.write("lib/c.ts", "export const c = 3\n")

    const busy = agy(dir, "stop", { ...base, terminationReason: "NO_TOOL_CALL", fullyIdle: false, lastUserInput: "a" })
    expect(busy).toEqual({ decision: "allow" })
    expect(Object.keys(new FileSessionStore(dir).read("c").shell ?? {})).toEqual(["id:d1"])

    // The change alone does not continue the turn: it is queued for agy's next PreInvocation.
    const idle = agy(dir, "stop", { ...base, terminationReason: "NO_TOOL_CALL", fullyIdle: true, lastUserInput: "b" })
    expect(idle).toEqual({ decision: "allow" })
    expect(new FileSessionStore(dir).read("c").shell).toBeUndefined()
    expect(new FileSessionStore(dir).read("c").files?.[r.root]).toEqual(["lib/c.ts"])
    expect(JSON.stringify(agy(dir, "pre-invocation", base))).toContain("lib/c.ts changed while your shell command ran")
  })

  it("found at a Stop that may not block (no handover) are queued for the next turn", () => {
    const r = libRepo()
    const dir = stateDir()
    const base = { conversationId: "c2", workspacePaths: [r.root], cwd: r.root }
    agy(dir, "pre-shell", { ...base, toolCall: { id: "x1", name: "run_command", args: { CommandLine: "npx fix lib" } } })
    pastClockSlack()
    r.write("lib/c.ts", "export const c = 4\n")
    expect(agy(dir, "stop", { ...base, terminationReason: "ERROR" })).toEqual({ decision: "allow" })
    const next = JSON.stringify(agy(dir, "pre-invocation", base))
    expect(next).toContain("lib/c.ts changed while your shell command ran")
    expect(next).toContain("Rec Lib")
  })
})

describe("agy Stop: another Stop hook's continuation (continuationActive, else executionNum > 0) still checks, once per turn", () => {
  // The review's `d-execnum.mjs` and `d-other-hook-continue.mjs`: the flag is set after any Stop hook's `continue`, so
  // with a turn key (lastUserInput) the engine ignores it and the turn's signature stops a repeat block instead.
  const broken = record({ scope: ["nowhere/**"] })
  const session = (conversationId: string | null = "c") => {
    const r = makeRepo()
    cleanups.push(r.cleanup)
    r.write("src/a.ts", "export const a = 1\n").commit()
    const dir = stateDir()
    const base = { ...(conversationId ? { conversationId } : {}), cwd: r.root, workspacePaths: [r.root], lastUserInput: "turn 4" }
    const agy = (event: "pre-edit" | "stop", input: AgyHookInput): Record<string, unknown> =>
      JSON.parse(new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle(event, input)) as Record<string, unknown>
    const write = (content: string): void => {
      agy("pre-edit", { ...base, toolCall: { id: "e", name: "edit_file", args: { Path: join(r.root, "src/a.ts") } } })
      r.write("src/a.ts", content)
    }
    const stop = (fields: Partial<AgyHookInput>): Record<string, unknown> =>
      agy("stop", { ...base, terminationReason: "NO_TOOL_CALL", fullyIdle: true, ...fields })
    return { r, write, stop }
  }
  const LONG4 = "// 1\n// 2\n// 3\n// 4\nexport const a = 2\n"

  it("continuationActive false with executionNum 3 still blocks over a long comment", () => {
    const { write, stop } = session()
    write(LONG4)
    const out = stop({ continuationActive: false, executionNum: 3 })
    expect(out.decision).toBe("continue")
    expect(String(out.reason)).toContain("src/a.ts:1")
  })

  it.each<[string, Partial<AgyHookInput>]>([
    ["continuationActive: true", { continuationActive: true, executionNum: 1 }],
    ["executionNum > 0 (continuationActive absent)", { executionNum: 1 }],
  ])("a long comment written in another hook's continuation blocks (%s)", (_, continued) => {
    const { write, stop } = session()
    write("export const a = 2\n")
    expect(stop({ continuationActive: false, executionNum: 0 })).toEqual({ decision: "allow" })
    write(LONG4)
    const out = stop(continued)
    expect(out.decision).toBe("continue")
    expect(String(out.reason)).toContain("src/a.ts:1")
  })

  it("does not block again right after its own block with nothing written; a write with the problem still there does", () => {
    const { r, write, stop } = session()
    r.write("docs/chochin/adr/a.md", broken)
    expect(stop({ continuationActive: false, executionNum: 0 }).decision).toBe("continue")
    expect(stop({ continuationActive: true, executionNum: 1 })).toEqual({ decision: "allow" })
    write("export const a = 3\n")
    const again = stop({ continuationActive: true, executionNum: 2 })
    expect(again.decision).toBe("continue")
    expect(String(again.reason)).toContain("scope glob matches no file: nowhere/**")
  })

  it("with no turn key (no conversationId), a continuation lets the turn end as before", () => {
    const { r, stop } = session(null)
    r.write("docs/chochin/adr/a.md", broken)
    expect(stop({ continuationActive: true, executionNum: 1 })).toEqual({ decision: "allow" })
    expect(stop({ executionNum: 2 })).toEqual({ decision: "allow" })
    expect(stop({ executionNum: 0 }).decision).toBe("continue")
  })
})

describe("heldForeground lastStopBlock clearing", () => {
  it("clears lastStopBlock on a non-mass-change write and keeps it on zero files or a mass change", () => {
    const r = makeRepo()
    cleanups.push(r.cleanup)
    r.write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const run = (event: "pre-shell" | "stop", input: ClaudeHookInput): Out => {
      if (event === "pre-shell") pastClockSlack()
      const raw = new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} }).handle(event, input)
      return raw ? (JSON.parse(raw) as Out) : {}
    }
    const base = { session_id: "s", cwd: r.root, prompt_id: "p1", background_tasks: [] }

    // Initial keyed Stop blocks and records lastStopBlock.
    expect(run("stop", base).decision).toBe("block")
    const sig = store.read("s").lastStopBlock
    expect(sig).toBeTruthy()

    // Cut-off shell call with zero changed files keeps lastStopBlock.
    run("pre-shell", { ...base, tool_name: "Bash", tool_use_id: "t0", tool_input: { command: "true" } })
    expect(run("stop", base)).toEqual({})
    expect(store.read("s").lastStopBlock).toBe(sig)

    // Cut-off shell call with a mass change (> default 30 files) keeps lastStopBlock.
    run("pre-shell", { ...base, tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "gen" } })
    for (let i = 0; i < 35; i++) r.write(`src/m${i}.ts`, "x\n")
    expect(run("stop", base)).toEqual({})
    expect(store.read("s").lastStopBlock).toBe(sig)

    // Cut-off shell call with a single changed file clears lastStopBlock so Stop re-checks on the same turn key.
    run("pre-shell", { ...base, tool_name: "Bash", tool_use_id: "t2", tool_input: { command: "touch src/one.ts" } })
    r.write("src/one.ts", "x\n")
    expect(run("stop", base).decision).toBe("block")
  })
})
