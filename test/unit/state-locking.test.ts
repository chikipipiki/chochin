// Session-state locking: a lock held by another hook never costs text already marked shown, and a failed update
// marks nothing, so the records come back.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { FileSessionStore, type SessionState } from "../../src/hooks/state.ts"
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
  hookSpecificOutput?: { additionalContext?: string }
}

/** A session store whose lock for a key is held by someone else from its `lockFrom`-th update on. */
class LockingStore extends FileSessionStore {
  private calls = 0
  constructor(
    dir: string,
    private readonly lockFrom: number,
  ) {
    super(dir)
  }

  override update<T>(scopeKey: string | null | undefined, fn: (state: SessionState) => T): T {
    this.calls++
    const path = scopeKey ? this.sessionFilePath(scopeKey) : null
    if (path && this.calls >= this.lockFrom) mkdirSync(`${path}.lock`, { recursive: true })
    return super.update(scopeKey, fn)
  }
}

function claude(
  dir: string,
  event: "pre-shell" | "post-read" | "stop",
  input: ClaudeHookInput,
  store?: FileSessionStore,
): Out {
  if (event === "pre-shell") pastClockSlack()
  const raw = new ClaudeAdapter(store ? { store } : { stateDir: dir }).handle(event, input)
  return raw ? (JSON.parse(raw) as Out) : {}
}

const LONG = "// one\n// two\n// three\nx()\n"

describe("text already marked shown is never thrown away by a held lock", () => {
  it("a subagent's shell change marks nothing when the session's lock is held, so the record comes back", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    const call: ClaudeHookInput = {
      session_id: "s4",
      agent_id: "sub1",
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "tu-1",
      tool_input: { command: "echo x >> src/service.cs" },
    }
    claude(dir, "pre-shell", call)
    r.write("src/service.cs", "changed\n")
    const store = new FileSessionStore(dir)
    const lock = `${store.sessionFilePath("s4")}.lock`
    mkdirSync(lock)
    expect(claude(dir, "post-read", call)).toEqual({})
    expect(store.read("s4\0sub1").shown.some((k) => k.endsWith("\0a"))).toBe(false)
    rmSync(lock, { recursive: true })

    const read = claude(dir, "post-read", { ...call, tool_name: "Read", tool_input: { file_path: join(r.root, "src/service.cs") } })
    expect(read.hookSpecificOutput?.additionalContext).toContain("Decision A")
  })

  it("Claude keeps the shell message when the read briefing after it hits a held lock", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
      .write("docs/chochin/adr/b.md", record({ title: "Decision B", scope: ["lib/**"] }))
      .write("lib/l.ts", "l\n")
      .commit()
    const dir = stateDir()
    const call: ClaudeHookInput = {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "tu-1",
      tool_input: { command: "echo x >> src/service.cs && cat lib/l.ts" },
    }
    claude(dir, "pre-shell", call)
    r.write("src/service.cs", "changed\n")
    // The shell comparison's update goes through; the read briefing's (the second) finds the lock held.
    const out = claude(dir, "post-read", call, new LockingStore(dir, 2))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
    expect(out.reason).toContain("Decision A")
  })

  it("Stop keeps the comment lines when the background message after them hits a held lock", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    const call: ClaudeHookInput = {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "tu-1",
      tool_input: { command: "gen", run_in_background: true },
    }
    claude(dir, "pre-shell", call)
    claude(dir, "post-read", { ...call, tool_response: { backgroundTaskId: "bg1" } })
    r.write("src/gen.ts", LONG)
    // Updates: the ended commands (1), the comment lines (2), the background message (3, lock held).
    const out = claude(dir, "stop", { session_id: "s1", cwd: r.root, background_tasks: [] }, new LockingStore(dir, 3))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("1 comment(s) longer than")
    expect(out.reason).toContain("src/gen.ts:1")
    expect(out.reason).not.toContain("changed while your background shell command ran")
    // Nothing of the message was marked shown: its record still comes at the first edit.
    expect(new FileSessionStore(dir).read("s1").shown.some((k) => k.endsWith("\0a"))).toBe(false)
  })
})
