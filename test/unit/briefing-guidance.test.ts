// The guidance after a briefing's records ("Follow the accepted records…", "An undecided record is an open
// question…") is told once per agent, with the first record that needs it, and again after a compaction.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { renderBriefing, type BriefingSource, type HarnessContext } from "../../src/hooks/briefing.ts"
import { GUIDANCE_KEYS } from "../../src/hooks/sources/adr.ts"
import { FileSessionStore, type PendingItem } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

const ACCEPTED = "Follow the accepted records."
const UNDECIDED = "An undecided record is an open question."

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
    .write("src/a.ts", "a\n")
    .write("src/b.ts", "b\n")
    .write("src/c.ts", "c\n")
    .write("docs/chochin/adr/ra.md", record({ title: "Rec A", scope: ["src/a.ts"] }))
    .write("docs/chochin/adr/rb.md", record({ title: "Rec B", scope: ["src/b.ts"] }))
    .write("docs/chochin/adr/open.md", record({ title: "Open C", status: "undecided", scope: ["src/c.ts"] }))
    .commit()
}

interface Out {
  decision?: string
  reason?: string
  hookSpecificOutput?: { additionalContext?: string; permissionDecisionReason?: string }
}

class Agent {
  readonly dir: string
  constructor(
    readonly r: RepoFixture,
    readonly agent?: string,
    dir?: string,
  ) {
    this.dir = dir ?? mkdtempSync(join(tmpdir(), "chochin-guidance-"))
    if (!dir) cleanups.push(() => rmSync(this.dir, { recursive: true, force: true }))
  }

  private run(event: "post-read" | "pre-edit" | "pre-shell" | "session-start", input: ClaudeHookInput): Out {
    const raw = new ClaudeAdapter({ stateDir: this.dir }).handle(event, input)
    return raw ? (JSON.parse(raw) as Out) : {}
  }

  private base(): ClaudeHookInput {
    return { session_id: "s1", agent_id: this.agent, cwd: this.r.root }
  }

  read(file: string): string {
    const out = this.run("post-read", { ...this.base(), tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
    return out.hookSpecificOutput?.additionalContext ?? ""
  }

  edit(file: string): string {
    const out = this.run("pre-edit", { ...this.base(), tool_name: "Edit", tool_input: { file_path: join(this.r.root, file) } })
    return out.hookSpecificOutput?.permissionDecisionReason ?? ""
  }

  shell(command: string, act: () => void): Out {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: "tu-1", tool_input: { command } }
    pastClockSlack()
    this.run("pre-shell", call)
    act()
    return this.run("post-read", call)
  }

  compact(): void {
    this.run("session-start", { ...this.base(), source: "compact" })
  }

  shown(): string[] {
    return new FileSessionStore(this.dir).read(this.agent ? `s1\0${this.agent}` : "s1").shown
  }
}

describe("guidance told once per agent", () => {
  it("follows the first accepted record only; later briefings still name each record's status", () => {
    const a = new Agent(repo())
    const first = a.read("src/a.ts")
    expect(first).toContain("ra  [accepted]  Rec A")
    expect(first).toContain(ACCEPTED)
    expect(a.shown()).toContain(GUIDANCE_KEYS.accepted)

    const second = a.read("src/b.ts")
    expect(second).toContain("rb  [accepted]  Rec B")
    expect(second).not.toContain(ACCEPTED)
  })

  it("tells the undecided guidance with the first undecided record, apart from the accepted one", () => {
    const a = new Agent(repo())
    a.read("src/a.ts")
    const open = a.read("src/c.ts")
    expect(open).toContain("open  [undecided]  Open C")
    expect(open).toContain(UNDECIDED)
    expect(open).not.toContain(ACCEPTED)
    expect(a.read("src/c.ts")).toBe("")
  })

  it("tells it again after a compaction, and to each subagent", () => {
    const r = repo()
    const a = new Agent(r)
    a.read("src/a.ts")
    a.compact()
    expect(a.read("src/b.ts")).toContain(ACCEPTED)

    const sub = new Agent(r, "sub-1", a.dir)
    expect(sub.read("src/b.ts")).toContain(ACCEPTED)
  })

  it("leaves the pause self-contained without it: what to read, then send the edit again", () => {
    const a = new Agent(repo())
    a.read("src/a.ts")
    const pause = a.edit("src/b.ts")
    expect(pause).toContain("Edit paused once: read the records that apply to src/b.ts")
    expect(pause).toContain("then send the edit again, changed if it needs to be")
    expect(pause).toContain("rb  [accepted]  Rec B")
    expect(pause).not.toContain(ACCEPTED)
  })

  it("comes with a pause or shell-change message when that is the agent's first", () => {
    const a = new Agent(repo())
    expect(a.edit("src/a.ts")).toContain(ACCEPTED)

    const b = new Agent(repo())
    const out = b.shell("sed -i '' s/b/x/ src/b.ts", () => b.r.write("src/b.ts", "x\n"))
    expect(out.reason).toContain("apply to src/b.ts, which changed while your shell command ran")
    expect(out.reason).toContain(ACCEPTED)
    expect(out.reason).toContain("If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.")
    expect(b.read("src/a.ts")).not.toContain(ACCEPTED)
  })

  it("is marked told only when a record that needs it renders", () => {
    const a = new Agent(repo())
    expect(a.read("src/service.cs")).toBe("")
    expect(a.shown()).not.toContain(GUIDANCE_KEYS.accepted)
    a.read("src/a.ts")
    expect(a.shown()).toContain(GUIDANCE_KEYS.accepted)
  })
})

describe("guidance told once per output, across sources (review 4, item 4)", () => {
  const count = (text: string): number => text.split(ACCEPTED).length - 1
  // One command both changes src/a.ts (under ra) and reads src/b.ts (under rb).
  const command = "sed -i.bak s/a/x/ src/a.ts && rm src/a.ts.bak && cat src/b.ts"

  it("Claude Code: the shell-change block and the read briefing of one call carry it once", () => {
    const a = new Agent(repo())
    const out = a.shell(command, () => a.r.write("src/a.ts", "x\n"))
    const all = `${out.reason ?? ""}\n${out.hookSpecificOutput?.additionalContext ?? ""}`
    expect(out.reason).toContain("apply to src/a.ts, which changed while your shell command ran")
    expect(out.hookSpecificOutput?.additionalContext).toContain("rb  [accepted]  Rec B")
    expect(count(all)).toBe(1)
  })

  it("agy: the next PreInvocation's message, holding the read briefing and the shell change, carries it once", () => {
    const r = repo()
    const dir = mkdtempSync(join(tmpdir(), "chochin-guidance-"))
    cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
    const agy = (event: "pre-shell" | "post-read" | "pre-invocation", input: AgyHookInput): string => {
      if (event === "pre-shell") pastClockSlack()
      return new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle(event, input)
    }
    const call: AgyHookInput = {
      conversationId: "g1",
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { id: "c1", name: "run_command", args: { CommandLine: command } },
    }
    agy("pre-shell", call)
    r.write("src/a.ts", "x\n")
    agy("post-read", call)
    const raw = agy("pre-invocation", { conversationId: "g1", workspacePaths: [r.root] })
    const text = (JSON.parse(raw) as { injectSteps: Array<{ systemMessage: { systemMessage: string } }> }).injectSteps[0]
      .systemMessage.systemMessage
    expect(text).toContain("src/a.ts changed while your shell command ran")
    expect(text).toContain("rb  [accepted]  Rec B")
    expect(count(text)).toBe(1)
  })
})

describe("renderBriefing passes guidance told by one source on to the next", () => {
  // A source that prints its items and the guidance unless the shown set it is given already holds it.
  const source = (id: string): BriefingSource => ({
    id,
    appliesOn: ["read"],
    collect: () => ({ items: [], silentShownKeys: [] }),
    render: (items, _ctx, opts) =>
      [...items.map((i) => String(i.data.text)), ...(opts?.shown?.has("g") ? [] : ["GUIDANCE"])].join("\n"),
  })
  const item = (sourceId: string, text: string): PendingItem => ({ sourceId, keys: [text], marks: ["g"], data: { text } })
  const ctx: HarnessContext = {
    cliCmd: "chochin",
    cliOnPath: true,
    skillName: "s",
    delivery: "inline",
    nativeRuleDirs: [],
    nativeRulesOnShellView: false,
    searchNamesOnly: false,
    budget: 9000,
  }

  it("tells it once for queued items of two sources in one flush or pause, and not at all when already shown", () => {
    const sources = [source("one"), source("two")]
    const items = [item("one", "read b"), item("two", "changed a")]
    expect(renderBriefing(items, sources, ctx, { shown: new Set() })).toBe("read b\nGUIDANCE\nchanged a")
    expect(renderBriefing(items, sources, ctx, { shown: new Set(["g"]) })).toBe("read b\nchanged a")
  })
})
