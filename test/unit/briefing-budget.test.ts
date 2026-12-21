// H4 (briefings stay under a budget; overflow waits in the queue, never marked shown undelivered), on every path:
// reads, the pause, the shell message, the first-write reminder and Stop's comment lines; and the Bash failure path
// (PostToolUseFailure goes through the same shell-write check).
import { chmodSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import {
  Budget,
  fitItems,
  flush,
  renderBriefing,
  type BriefingSource,
  type HarnessContext,
} from "../../src/hooks/briefing.ts"
import { CLAUDE_BUDGET, claudeContext } from "../../src/hooks/adapters/claude.ts"
import { ScopedRuleBriefingSource } from "../../src/hooks/sources/rules.ts"
import { existingStateDir } from "../../src/core/state-dir.ts"
import { FileSessionStore, type PendingItem, type SessionState } from "../../src/hooks/state.ts"
import { resetBreadthCache, scopeBreadths } from "../../src/records/breadth.ts"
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

/** An `.agents/rules` rule on `src/**` whose body is `size` characters, starting with its own name. */
function rule(name: string, size: number): string {
  const head = `Rule ${name} body.`
  return `---\ntrigger: glob\nglobs: "src/**"\n---\n\n${head}${"x".repeat(Math.max(0, size - head.length))}\n`
}

interface ClaudeOut {
  hookSpecificOutput?: { hookEventName?: string; permissionDecision?: string; permissionDecisionReason?: string; additionalContext?: string }
  decision?: string
  reason?: string
}

/** Every character a Claude output hands the agent. */
function carried(out: ClaudeOut): number {
  return (
    (out.reason?.length ?? 0) +
    (out.hookSpecificOutput?.additionalContext?.length ?? 0) +
    (out.hookSpecificOutput?.permissionDecisionReason?.length ?? 0)
  )
}

class Claude {
  readonly dir = stateDir()
  constructor(
    readonly r: RepoFixture,
    readonly session = "s1",
  ) {}

  private base(): ClaudeHookInput {
    return { session_id: this.session, cwd: this.r.root }
  }

  run(event: "pre-edit" | "pre-shell" | "post-read" | "post-failure" | "stop", input: ClaudeHookInput): ClaudeOut {
    if (event === "pre-shell") pastClockSlack()
    const raw = new ClaudeAdapter({ stateDir: this.dir }).handle(event, { ...this.base(), ...input })
    return raw ? (JSON.parse(raw) as ClaudeOut) : {}
  }

  read(file: string): ClaudeOut {
    return this.run("post-read", { tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
  }

  bash(command: string, id = "tu-1"): ClaudeOut {
    return this.run("post-read", { tool_name: "Bash", tool_use_id: id, tool_input: { command } })
  }

  edit(file: string, tool = "Edit"): ClaudeOut {
    return this.run("pre-edit", { tool_name: tool, tool_input: { file_path: join(this.r.root, file) } })
  }

  stop(): ClaudeOut {
    return this.run("stop", { stop_hook_active: false })
  }

  /** `command`'s effect (`act`) between its pre-shell hook and `event`. */
  shell(command: string, act: () => void, event: "post-read" | "post-failure" = "post-read", id = "tu-1"): ClaudeOut {
    this.run("pre-shell", { tool_name: "Bash", tool_use_id: id, tool_input: { command } })
    act()
    return this.run(event, { tool_name: "Bash", tool_use_id: id, tool_input: { command } })
  }

  state(): SessionState {
    return new FileSessionStore(this.dir).read(this.session)
  }
}

const CTX: HarnessContext = claudeContext()

/** A source rendering each item's `text`, with a one-line header and an optional compact form. */
function textSource(id: string, compact?: (item: PendingItem) => PendingItem): BriefingSource {
  return {
    id,
    appliesOn: ["read"],
    collect: () => ({ items: [], silentShownKeys: [] }),
    render: (items) => (items.length === 0 ? null : ["HEADER", ...items.map((i) => String(i.data.text))].join("\n")),
    ...(compact ? { compact } : {}),
  }
}

function item(key: string, text: string, sourceId = "t"): PendingItem {
  return { sourceId, keys: [key], data: { text } }
}

describe("fitItems (H4)", () => {
  const sources = [textSource("t", (i) => ({ ...i, data: { text: `short ${i.keys[0]}` } }))]
  const render = (xs: readonly PendingItem[]): string | null => renderBriefing(xs, sources, CTX)

  it("takes items in order until the next whole item would pass the limit; the rest are left whole", () => {
    const items = [item("a", "a".repeat(50)), item("b", "b".repeat(50)), item("c", "c".repeat(5))]
    const fitted = fitItems(items, sources, render, 100, CLAUDE_BUDGET)
    expect(fitted.items.map((i) => i.keys[0])).toEqual(["a"])
    // Stops at b even though c alone would still fit: order is kept.
    expect(fitted.rest.map((i) => i.keys[0])).toEqual(["b", "c"])
    expect(fitted.text?.length).toBeLessThanOrEqual(100)
  })

  it("compacts an item whose rendering alone passes the whole budget", () => {
    const fitted = fitItems([item("big", "z".repeat(CLAUDE_BUDGET + 10))], sources, render, CLAUDE_BUDGET, CLAUDE_BUDGET)
    expect(fitted.items).toHaveLength(1)
    expect(fitted.text).toBe("HEADER\nshort big")
  })

  it("takes a first item that still passes only when a whole budget is free, so the queue never stalls", () => {
    const plain = [textSource("t")]
    const r = (xs: readonly PendingItem[]): string | null => renderBriefing(xs, plain, CTX)
    const huge = [item("big", "z".repeat(CLAUDE_BUDGET + 10))]
    expect(fitItems(huge, plain, r, CLAUDE_BUDGET, CLAUDE_BUDGET).items).toHaveLength(1)
    expect(fitItems(huge, plain, r, CLAUDE_BUDGET - 1, CLAUDE_BUDGET).items).toHaveLength(0)
  })

  it("flush marks only rendered items shown, leaves the rest queued unmarked and charges the budget", () => {
    const state: SessionState = {
      shown: [],
      flagged: [],
      roots: [],
      pending: [item("a", "a".repeat(5000)), item("b", "b".repeat(5000)), item("c", "c")],
    }
    const budget = new Budget(CTX.budget)
    const text = flush(state, sources, CTX, budget)
    expect(text).toContain("aaaa")
    expect(text).not.toContain("bbbb")
    expect(state.shown).toEqual(["a"])
    expect(state.pending.map((p) => p.keys[0])).toEqual(["b", "c"])
    expect(budget.remaining).toBe(CLAUDE_BUDGET - (text?.length ?? 0) - 1)

    const next = flush(state, sources, CTX)
    expect(next).toContain("bbbb")
    expect(next).toContain("HEADER\n" + "b".repeat(5000) + "\nc")
    expect(state.pending).toEqual([])
  })
})

describe("read briefings under the budget (H4, claude)", () => {
  it("renders whole rules until the next would pass the budget; the rest wait unmarked and come first next time", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 4000))
      .write(".agents/rules/r2.md", rule("two", 4000))
      .write(".agents/rules/r3.md", rule("three", 4000))
    const s = new Claude(r)

    const first = s.read("src/service.cs")
    const text = first.hookSpecificOutput?.additionalContext ?? ""
    expect(text.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    expect(text).toContain("Rule one body.")
    expect(text).toContain("Rule two body.")
    expect(text).not.toContain("Rule three")
    // r3 waits in the queue, not marked shown.
    expect(s.state().pending.map((p) => p.data.file)).toEqual([".agents/rules/r3.md"])
    expect(s.state().shown.some((k) => k.includes("r3.md"))).toBe(false)

    // The next post-read flushes the queue, even a Bash call that reads nothing, under a header that says when it was read.
    const second = s.bash("npm test")
    expect(second.hookSpecificOutput?.additionalContext).toMatch(/^Rules that apply to files read earlier \(each is told once\):\n/)
    expect(second.hookSpecificOutput?.additionalContext).toContain("Rule three body.")
    expect(s.state().pending).toEqual([])
    expect(s.bash("npm test")).toEqual({})
  })

  it("tells queued records under their own header, then this read's", () => {
    const decision = `Decide it ${"with many words ".repeat(20)}now.`
    const r = repo()
    for (let i = 0; i < 40; i++) {
      r.write(`docs/chochin/adr/q${i}.md`, record({ title: `Queued ${i}`, decision, scope: ["lib/**"] }))
    }
    r.write("docs/chochin/adr/w.md", record({ title: "Web rule", scope: ["web/**"] }))
    r.write("lib/q.ts", "q\n").write("web/w.ts", "w\n").commit()
    const s = new Claude(r)
    const first = s.read("lib/q.ts").hookSpecificOutput?.additionalContext ?? ""
    expect(first.startsWith("Records that apply to what you just read")).toBe(true)
    // What did not fit waits in the queue; the next read tells it first, under its own header, then its own record.
    expect(s.state().pending.length).toBeGreaterThan(0)
    const next = s.read("web/w.ts").hookSpecificOutput?.additionalContext ?? ""
    expect(next.startsWith("Records that apply to files read earlier")).toBe(true)
    expect(next).toContain("\nRecords that apply to what you just read")
    expect(next.indexOf("Queued")).toBeLessThan(next.indexOf("w  [accepted]  Web rule"))
  })

  it("gives queued items the budget before the call's own items", () => {
    const r = repo()
      .write(".agents/rules/a1.md", `---\ntrigger: glob\nglobs: "src/a/**"\n---\n\nRule a1.${"x".repeat(6000)}\n`)
      .write(".agents/rules/a2.md", `---\ntrigger: glob\nglobs: "src/a/**"\n---\n\nRule a2.${"x".repeat(6000)}\n`)
      .write(".agents/rules/b1.md", `---\ntrigger: glob\nglobs: "src/b/**"\n---\n\nRule b1.${"x".repeat(6000)}\n`)
      .write("src/a/x.ts", "a\n")
      .write("src/b/y.ts", "b\n")
    const s = new Claude(r)
    expect(s.read("src/a/x.ts").hookSpecificOutput?.additionalContext).toContain("Rule a1.")
    // a2 is queued; reading b/y.ts tells a2 first, and b1 (which no longer fits) waits.
    const next = s.read("src/b/y.ts").hookSpecificOutput?.additionalContext ?? ""
    expect(next).toContain("Rule a2.")
    expect(next).not.toContain("Rule b1.")
    expect(s.state().pending.map((p) => p.data.file)).toEqual([".agents/rules/b1.md"])
  })

  it("renders a rule too big for the budget on its own as its path, asking to read the file", () => {
    const r = repo().write(".agents/rules/huge.md", rule("huge", CLAUDE_BUDGET + 3000))
    const s = new Claude(r)
    const text = s.read("src/service.cs").hookSpecificOutput?.additionalContext ?? ""
    expect(text).toContain("--- .agents/rules/huge.md")
    expect(text).toContain("read this rule file")
    expect(text).not.toContain("Rule huge body.")
    expect(text.length).toBeLessThan(500)
    expect(s.state().pending).toEqual([])
  })

  it("keeps many records under the budget, specific ones first, and the remainder queued", () => {
    const r = repo()
    // One sentence, cut at H6's 300 chars: 40 lines pass the budget.
    const long = "a decision that goes on for a while to make each briefing line long ".repeat(6)
    for (let i = 0; i < 40; i++) {
      r.write(`docs/chochin/adr/r${String(i).padStart(2, "0")}.md`, record({ title: `Record ${i}`, decision: `${long}End.` }))
    }
    const s = new Claude(r)
    const text = s.read("src/service.cs").hookSpecificOutput?.additionalContext ?? ""
    expect(text.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    // Footers ride along with what was rendered.
    expect(text).toContain("Follow the accepted records.")
    const queued = s.state().pending.length
    expect(queued).toBeGreaterThan(0)
    const told = text.split("\n").filter((l) => l.includes("[accepted]")).length
    expect(told + queued).toBe(40)
    // The records told, and the once-per-agent guidance told with them.
    expect(s.state().shown.length).toBe(told + 1)
  })
})

describe("the pre-edit pause under the budget (H4)", () => {
  it("includes queued items ahead of its own records, and tells nothing twice", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 5000))
      .write(".agents/rules/r2.md", rule("two", 5000))
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
    const s = new Claude(r)
    // A read tells a and r1; r2 waits.
    const read = s.read("src/service.cs").hookSpecificOutput?.additionalContext ?? ""
    expect(read).toContain("Rule one body.")
    expect(read).not.toContain("Rule two")
    r.write("docs/chochin/adr/b.md", record({ title: "Decision B" }))

    const out = s.edit("src/service.cs")
    expect(out.hookSpecificOutput?.permissionDecision).toBe("deny")
    const reason = out.hookSpecificOutput?.permissionDecisionReason ?? ""
    expect(reason.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    expect(reason).toContain("Rule two body.")
    expect(reason).toContain("b  [accepted]  Decision B")
    expect(reason).not.toContain("a  [accepted]")
    expect(reason.indexOf("Rule two body.")).toBeLessThan(reason.indexOf("Edit paused once"))
    expect(s.state().pending).toEqual([])
  })

  it("keeps room for its first record when the queue alone would fill the budget; the rest stay queued", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 8500))
      .write(".agents/rules/r2.md", rule("two", 8500))
    const s = new Claude(r)
    s.read("src/service.cs")
    expect(s.state().pending.map((p) => p.data.file)).toEqual([".agents/rules/r2.md"])
    r.write("docs/chochin/adr/a.md", record({ title: "Decision A" }))

    const out = s.edit("src/service.cs")
    const reason = out.hookSpecificOutput?.permissionDecisionReason ?? ""
    expect(out.hookSpecificOutput?.permissionDecision).toBe("deny")
    expect(reason).toContain("a  [accepted]  Decision A")
    expect(reason).not.toContain("Rule two")
    expect(reason.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    expect(s.state().pending.map((p) => p.data.file)).toEqual([".agents/rules/r2.md"])
  })

  it("drops queued copies of the records it tells, and queues its own leftovers once", () => {
    const r = repo()
    // One sentence, cut at H6's 300 chars: 40 lines pass the budget.
    const long = "a decision that goes on for a while to make each briefing line long ".repeat(6)
    for (let i = 0; i < 40; i++) {
      r.write(`docs/chochin/adr/r${String(i).padStart(2, "0")}.md`, record({ title: `Record ${i}`, decision: `${long}End.` }))
    }
    const s = new Claude(r)
    s.read("src/service.cs")
    const queuedBefore = s.state().pending.map((p) => p.keys[0])
    expect(queuedBefore.length).toBeGreaterThan(0)

    const reason = s.edit("src/service.cs").hookSpecificOutput?.permissionDecisionReason ?? ""
    expect(reason).toContain("Edit paused once")
    // Told in the pause's edit form only, not also as a queued read.
    expect(reason).not.toContain("Records that apply to what you just read")
    const lines = reason.split("\n").filter((l) => l.includes("[accepted]"))
    expect(new Set(lines).size).toBe(lines.length)
    const left = s.state().pending.map((p) => p.keys[0])
    expect(new Set(left).size).toBe(left.length)
    expect(lines.length + left.length).toBe(queuedBefore.length)
  })
})

describe("the shell message under the budget (H4)", () => {
  it("shares one budget between the block message and the context, queued items first", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 5000))
      .write(".agents/rules/r2.md", rule("two", 5000))
      .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
      .commit()
    const s = new Claude(r)
    s.read("src/service.cs")
    expect(s.state().pending.map((p) => p.data.file)).toEqual([".agents/rules/r2.md"])
    r.write("docs/chochin/adr/b.md", record({ title: "Decision B", scope: ["src/service.cs"] })).commit()

    const out = s.shell("sed -i '' s/a/b/ src/service.cs", () => r.write("src/service.cs", "changed\n"))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
    expect(out.reason).toContain("b  [accepted]  Decision B")
    expect(out.hookSpecificOutput?.additionalContext).toContain("Rule two body.")
    expect(carried(out)).toBeLessThanOrEqual(CLAUDE_BUDGET)
    // The renderShellChange header still holds: the edit header line is replaced. The guidance for accepted records
    // went with the first read's briefing (once per agent); the message still says what to do.
    expect(out.reason).not.toContain("Edit paused once")
    expect(out.reason).not.toContain("Follow the accepted records.")
    expect(out.reason).toContain("If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.")
  })
})

describe("the first-write reminder flushes the queue on inline harnesses", () => {
  it("queued items first, then the reminder, under one budget", () => {
    const decision = `Decide it ${"with many words ".repeat(20)}now.`
    const r = repo().write("docs/chochin/adr/rs.md", record({ title: "Service rule", scope: ["src/**"] }))
    for (let i = 0; i < 40; i++) {
      r.write(`docs/chochin/adr/q${i}.md`, record({ title: `Queued ${i}`, decision, scope: ["lib/**"] }))
    }
    r.write("lib/q.ts", "q\n").commit()
    const s = new Claude(r)
    expect(s.read("src/service.cs").hookSpecificOutput?.additionalContext).toContain("rs")
    s.read("lib/q.ts")
    const queued = s.state().pending.length
    expect(queued).toBeGreaterThan(0)

    const text = s.edit("src/service.cs").hookSpecificOutput?.additionalContext ?? ""
    expect(text.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    // The queued records were read earlier, not by the edit: their header says so.
    expect(text.startsWith("Records that apply to files read earlier")).toBe(true)
    expect(text.trimEnd().endsWith("Writing src/service.cs: records in force: rs (Service rule).")).toBe(true)
    expect(s.state().pending.length).toBeLessThan(queued)
  })
})

describe("Stop's comment lines stay within the budget", () => {
  const commentCount = (text: string): number => Number(/(\d+) comment\(s\) longer than/.exec(text)?.[1] ?? 0)

  it("renders the comment lines that fit, claims only those, and lists the rest at the next Stop", () => {
    const r = repo().commit()
    const s = new Claude(r)
    const block = (i: number): string =>
      `// ${"explains why this part is written the way it is ".repeat(2)}${i}\n// two\n// three\nf${i}()\n\n`
    for (let f = 0; f < 10; f++) {
      const file = `src/gen/m${f}.ts`
      s.edit(file, "Write")
      r.write(file, Array.from({ length: 10 }, (_, i) => block(i)).join(""))
    }

    const first = s.stop().reason ?? ""
    expect(first.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    const n1 = commentCount(first)
    expect(n1).toBeGreaterThan(0)
    expect(n1).toBeLessThan(100)
    expect(s.state().flagged).toHaveLength(n1)

    const second = s.stop().reason ?? ""
    const n2 = commentCount(second)
    expect(n2).toBeGreaterThan(0)
    expect(s.state().flagged).toHaveLength(n1 + n2)
    // No comment is listed twice.
    const listed = (text: string): string[] => text.split("\n").filter((l) => l.startsWith("  src/gen/"))
    expect(listed(second).some((l) => listed(first).includes(l))).toBe(false)
  })
})

describe("agy: the shell message is marked shown only when flushed (H4, report A item 6)", () => {
  function agy(dir: string, event: "pre-shell" | "post-read" | "pre-invocation", input: AgyHookInput): string {
    if (event === "pre-shell") pastClockSlack()
    return new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }).handle(event, input)
  }

  it("queues the records unmarked at post time and marks them at PreInvocation", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    const conv = "conv-shell"
    const call: AgyHookInput = {
      conversationId: conv,
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { id: "c1", name: "run_command", args: { CommandLine: "sed -i '' s/a/b/ src/service.cs" } },
    }
    agy(dir, "pre-shell", call)
    r.write("src/service.cs", "changed\n")
    expect(agy(dir, "post-read", call)).toBe("{}")

    const store = new FileSessionStore(dir)
    expect(store.read(conv).shown.some((k) => k.endsWith("\0a"))).toBe(false)
    expect(store.read(conv).pending).toHaveLength(1)

    const out = JSON.parse(agy(dir, "pre-invocation", { conversationId: conv })) as {
      injectSteps?: Array<{ systemMessage: { systemMessage: string } }>
    }
    const text = out.injectSteps?.[0].systemMessage.systemMessage ?? ""
    expect(text).toContain("src/service.cs changed while your shell command ran")
    expect(text).toContain("a  [accepted]  Decision A")
    expect(store.read(conv).shown.some((k) => k.endsWith("\0a"))).toBe(true)
    expect(store.read(conv).pending).toEqual([])
  })

  it("flushes under the budget at PreInvocation and keeps the rest for the next one", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 5000))
      .write(".agents/rules/r2.md", rule("two", 5000))
    const dir = stateDir()
    const conv = "conv-budget"
    agy(dir, "post-read", {
      conversationId: conv,
      workspacePaths: [r.root],
      toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
    })
    const inject = (raw: string): string =>
      (JSON.parse(raw) as { injectSteps?: Array<{ systemMessage: { systemMessage: string } }> }).injectSteps?.[0]
        .systemMessage.systemMessage ?? ""
    const first = inject(agy(dir, "pre-invocation", { conversationId: conv }))
    expect(first.length).toBeLessThanOrEqual(CLAUDE_BUDGET)
    expect(first).toContain("Rule one body.")
    expect(first).not.toContain("Rule two")
    expect(inject(agy(dir, "pre-invocation", { conversationId: conv }))).toContain("Rule two body.")
    expect(agy(dir, "pre-invocation", { conversationId: conv })).toBe("{}")
  })
})

describe("a failing Bash call goes through the shell-write check (PostToolUseFailure)", () => {
  it("returns the shell message as PostToolUseFailure additionalContext, never a decision", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Claude(r)
    const out = s.shell(
      "sed -i '' s/a/b/ src/service.cs && npm test",
      () => r.write("src/service.cs", "changed\n"),
      "post-failure",
    )
    expect(out.decision).toBeUndefined()
    expect(out.reason).toBeUndefined()
    expect(out.hookSpecificOutput?.hookEventName).toBe("PostToolUseFailure")
    const text = out.hookSpecificOutput?.additionalContext ?? ""
    expect(text).toContain("src/service.cs changed while your shell command ran")
    expect(text).toContain("a  [accepted]  Decision A")
    // Marked shown, the snapshot dropped, the file recorded for Stop.
    expect(s.state().shell).toBeUndefined()
    expect(s.state().files?.[r.root]).toEqual(["src/service.cs"])
    expect(s.read("src/service.cs")).toEqual({})
  })

  it("briefs what a failing command read", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const s = new Claude(r)
    const out = s.shell("cat src/service.cs && false", () => {}, "post-failure")
    expect(out.hookSpecificOutput?.hookEventName).toBe("PostToolUseFailure")
    expect(out.hookSpecificOutput?.additionalContext).toContain("Records that apply to what you just read")
  })

  it("ignores a tool other than Bash, and agy never uses the event", () => {
    const r = repo()
    const s = new Claude(r)
    expect(s.run("post-failure", { tool_name: "Read", tool_input: { file_path: join(r.root, "src/service.cs") } })).toEqual({})
    const out = new AgyAdapter({ stateDir: stateDir(), bundle: BUNDLE_PATH, platform: "darwin" }).handle(
      "post-failure",
      { conversationId: "c" },
    )
    expect(out).toBe("{}")
  })
})

describe("breadth uses the session store's state dir checks", () => {
  it("writes its cache in a safe state dir and skips one others can write to", () => {
    const r = repo().commit()
    const prev = process.env.CHOCHIN_STATE_DIR
    try {
      const safe = stateDir()
      process.env.CHOCHIN_STATE_DIR = safe
      expect(existingStateDir()).toBe(safe)
      resetBreadthCache()
      scopeBreadths(r.root, [["src/**"]])
      expect(readdirSync(join(safe, "breadth"))).toHaveLength(1)

      if (typeof process.getuid === "function") {
        const open = stateDir()
        chmodSync(open, 0o777)
        process.env.CHOCHIN_STATE_DIR = open
        expect(existingStateDir()).toBeNull()
        resetBreadthCache()
        expect(scopeBreadths(r.root, [["src/**"]]).size).toBe(1)
        expect(existsSync(join(open, "breadth"))).toBe(false)
      }
    } finally {
      if (prev === undefined) delete process.env.CHOCHIN_STATE_DIR
      else process.env.CHOCHIN_STATE_DIR = prev
      resetBreadthCache()
    }
  })
})

// Keep the rules source's compact form honest on its own.
describe("ScopedRuleBriefingSource.compact", () => {
  it("swaps the body for a request to read the file", () => {
    const src = new ScopedRuleBriefingSource()
    const big: PendingItem = { sourceId: "rules", keys: ["k"], data: { file: ".agents/rules/x.md", body: "b" } }
    expect(src.render([src.compact(big)])).toBe(
      "Rules that apply to what you just read (each is told once):\n--- .agents/rules/x.md\n(Too long to brief here: read this rule file.)",
    )
  })
})
