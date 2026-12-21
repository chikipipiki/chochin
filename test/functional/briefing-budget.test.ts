// Hook I/O through the built bundle for H4 (budget and queue) and the Bash failure path (PostToolUseFailure).
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { BUNDLE_PATH, PLUGIN_DIR, makeRepo, record, type RepoFixture } from "../fixture.ts"

const BUDGET = 9000

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-fn-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function hook(name: string, harness: string, payload: unknown, stateDir: string): string {
  return execFileSync("node", [BUNDLE_PATH, "hook", name, "--harness", harness], {
    input: JSON.stringify(payload),
    env: { ...process.env, CHOCHIN_STATE_DIR: stateDir },
    encoding: "utf8",
  })
}

function rule(name: string, size: number): string {
  const head = `Rule ${name} body.`
  return `---\ntrigger: glob\nglobs: "src/**"\n---\n\n${head}${"x".repeat(size - head.length)}\n`
}

interface ClaudeOut {
  hookSpecificOutput?: { hookEventName?: string; additionalContext?: string }
  decision?: string
  reason?: string
}

describe("claude manifest registers the failure path", () => {
  it("PostToolUseFailure Bash|PowerShell runs post-failure", () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN_DIR, ".claude-plugin/plugin.json"), "utf8")) as {
      hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>>
    }
    const entry = manifest.hooks.PostToolUseFailure?.find((e) => e.matcher === "Bash|PowerShell")
    expect(entry?.hooks[0].command).toContain("hook post-failure --harness claude")
  })
})

describe("claude manifest registers auto mode's denials", () => {
  it("PermissionDenied Bash|PowerShell|Monitor runs shell-denied, which prints nothing", () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN_DIR, ".claude-plugin/plugin.json"), "utf8")) as {
      hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>>
    }
    const entry = manifest.hooks.PermissionDenied?.find((e) => e.matcher === "Bash|PowerShell|Monitor")
    expect(entry?.hooks[0].command).toContain("hook shell-denied --harness claude")
    const payload = { session_id: "s", tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "rm -rf x" }, reason: "[x]" }
    expect(hook("shell-denied", "claude", payload, tempDir())).toBe("")
    expect(hook("shell-denied", "claude", { tool_name: "Bash", tool_input: 1 }, tempDir())).toBe("")
  })

  it("agy's hooks.json registers no such event", () => {
    expect(readFileSync(join(PLUGIN_DIR, "hooks.json"), "utf8")).not.toContain("shell-denied")
  })
})

describe("claude briefings under the budget (subprocess)", () => {
  it("a read briefing stays under the budget and the next post-read flushes the rest", () => {
    const r = repo()
      .write(".agents/rules/r1.md", rule("one", 4000))
      .write(".agents/rules/r2.md", rule("two", 4000))
      .write(".agents/rules/r3.md", rule("three", 4000))
    const dir = tempDir()
    const session = `t-${Date.now()}`
    const read = { session_id: session, cwd: r.root, tool_name: "Read", tool_input: { file_path: join(r.root, "src/service.cs") } }
    const first = JSON.parse(hook("post-read", "claude", read, dir)) as ClaudeOut
    const text = first.hookSpecificOutput?.additionalContext ?? ""
    expect(text.length).toBeLessThanOrEqual(BUDGET)
    expect(text).not.toContain("Rule three")

    const bash = { session_id: session, cwd: r.root, tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "true" } }
    const next = JSON.parse(hook("post-read", "claude", bash, dir)) as ClaudeOut
    expect(next.hookSpecificOutput?.additionalContext).toContain("Rule three body.")
  })

  it("a failing Bash call that changed a file gets the shell message as PostToolUseFailure context", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = tempDir()
    const call = {
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "toolu_f",
      tool_input: { command: "sed -i '' s/a/b/ src/service.cs && npm test" },
    }
    expect(hook("pre-shell", "claude", call, dir)).toBe("")
    r.write("src/service.cs", "changed\n")
    const out = JSON.parse(
      hook("post-failure", "claude", { ...call, error: "Exit code 1\nfailed", is_interrupt: false }, dir),
    ) as ClaudeOut
    expect(out.decision).toBeUndefined()
    expect(out.hookSpecificOutput?.hookEventName).toBe("PostToolUseFailure")
    expect(out.hookSpecificOutput?.additionalContext).toContain("src/service.cs changed while your shell command ran")
  })

  it("post-failure fails open on bad input", () => {
    expect(hook("post-failure", "claude", { tool_name: "Bash", tool_input: 1 }, tempDir())).toBe("")
  })

  it("the first-write reminder comes after the queued items in the PreToolUse context", () => {
    const decision = `Decide it ${"with many words ".repeat(20)}now.`
    const r = repo().write("docs/chochin/adr/rs.md", record({ title: "Service rule", scope: ["src/**"] }))
    for (let i = 0; i < 40; i++) {
      r.write(`docs/chochin/adr/q${i}.md`, record({ title: `Queued ${i}`, decision, scope: ["lib/**"] }))
    }
    r.write("lib/q.ts", "q\n").commit()
    const dir = tempDir()
    const base = { session_id: `pe-${Date.now()}`, cwd: r.root }
    const read = (file: string): string =>
      hook("post-read", "claude", { ...base, tool_name: "Read", tool_input: { file_path: join(r.root, file) } }, dir)
    read("src/service.cs")
    read("lib/q.ts")
    const out = JSON.parse(
      hook("pre-edit", "claude", { ...base, tool_name: "Edit", tool_input: { file_path: join(r.root, "src/service.cs") } }, dir),
    ) as ClaudeOut
    const text = out.hookSpecificOutput?.additionalContext ?? ""
    expect(text.length).toBeLessThanOrEqual(BUDGET)
    expect(text).toContain("Queued ")
    expect(text.trimEnd().endsWith("Writing src/service.cs: records in force: rs (Service rule).")).toBe(true)
  })
})
