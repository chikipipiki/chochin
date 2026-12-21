// Hook I/O through the built bundle for H1 (shell writes), I2 (first-write reminder), background commands checked at
// Stop (G3), commands that commit, mixed changes, and git never running a repo's fsmonitor.
import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { BUNDLE_PATH, PLUGIN_DIR, makeRepo, record, type RepoFixture } from "../fixture.ts"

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
    input: typeof payload === "string" ? payload : JSON.stringify(payload),
    env: { ...process.env, CHOCHIN_STATE_DIR: stateDir },
    encoding: "utf8",
  })
}

interface Out {
  decision?: string
  reason?: string
  hookSpecificOutput?: { additionalContext?: string }
}

/** A Claude hook's answer, parsed. */
function claude(name: string, payload: unknown, stateDir: string): Out {
  const raw = hook(name, "claude", payload, stateDir)
  return raw ? (JSON.parse(raw) as Out) : {}
}

interface Manifest {
  hooks?: Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>>
}

describe("manifests register the shell and read hooks", () => {
  const claudeHooks = (): Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>> =>
    (JSON.parse(readFileSync(join(PLUGIN_DIR, ".claude-plugin/plugin.json"), "utf8")) as {
      hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>>
    }).hooks

  it("claude: PostToolUse Read|Grep|Bash|PowerShell runs post-read", () => {
    const entry = claudeHooks().PostToolUse?.find((e) => e.matcher === "Read|Grep|Bash|PowerShell")
    expect(entry?.hooks[0].command).toContain("hook post-read --harness claude")
  })

  it("claude: PreToolUse and PostToolUseFailure cover PowerShell like Bash", () => {
    const hooks = claudeHooks()
    expect(hooks.PreToolUse?.find((e) => e.matcher === "Bash|PowerShell|Monitor")?.hooks[0].command).toContain(
      "hook pre-shell",
    )
    expect(hooks.PostToolUseFailure?.find((e) => e.matcher === "Bash|PowerShell")?.hooks[0].command).toContain(
      "hook post-failure",
    )
  })

  it("claude: a PreToolUse hook that fails or times out lets the call go ahead (Windows without Git Bash too)", () => {
    const pre = claudeHooks().PreToolUse ?? []
    expect(pre).toHaveLength(2)
    for (const entry of pre) {
      expect((entry.hooks[0] as { onFailure?: string }).onFailure, entry.matcher).toBe("continue")
    }
  })

  // A `Bash` matcher also runs on Monitor commands and hands them over as Bash calls with no post hook to follow; naming
  // Monitor makes Claude Code send them as `tool_name: "Monitor"`, which the adapter ignores (hooks: Match Monitor commands).
  it("claude: PreToolUse Bash|PowerShell|Monitor runs pre-shell", () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN_DIR, ".claude-plugin/plugin.json"), "utf8")) as Manifest
    const entry = manifest.hooks?.PreToolUse?.find((e) => e.matcher === "Bash|PowerShell|Monitor")
    expect(entry?.hooks[0].command).toContain("hook pre-shell --harness claude")
  })

  it("agy: PreToolUse run_command runs pre-shell", () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN_DIR, "hooks.json"), "utf8")) as {
      chochin: { PreToolUse: Array<{ matcher: string; hooks: Array<{ command: string }> }> }
    }
    const entry = manifest.chochin.PreToolUse.find((e) => e.matcher === "run_command")
    expect(entry?.hooks[0].command).toContain("hook pre-shell --harness agy")
  })
})

describe("claude shell writes (subprocess)", () => {
  it("pre-shell is silent, post-read Bash blocks with the records for the changed file", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = tempDir()
    const call = {
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "toolu_1",
      tool_input: { command: "sed -i '' s/a/b/ src/service.cs" },
    }
    expect(hook("pre-shell", "claude", call, dir)).toBe("")
    r.write("src/service.cs", "changed\n")
    const out = JSON.parse(hook("post-read", "claude", call, dir)) as { decision?: string; reason?: string }
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
    expect(out.reason).toContain("a  [accepted]  Decision A")
  })

  it("pre-shell fails open on bad input", () => {
    expect(hook("pre-shell", "claude", { tool_name: "Bash", tool_input: { command: 1 } }, tempDir())).toBe("")
  })

  it("pre-edit adds the first-write reminder as PreToolUse additionalContext without a decision", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
    const dir = tempDir()
    const session = `t-${Date.now()}`
    const file = join(r.root, "src/service.cs")
    hook("post-read", "claude", { session_id: session, cwd: r.root, tool_name: "Read", tool_input: { file_path: file } }, dir)
    const out = JSON.parse(
      hook("pre-edit", "claude", { session_id: session, cwd: r.root, tool_name: "Edit", tool_input: { file_path: file } }, dir),
    ) as { hookSpecificOutput?: Record<string, unknown> }
    expect(out.hookSpecificOutput).toEqual({
      hookEventName: "PreToolUse",
      additionalContext: "Writing src/service.cs: records in force: a (Decision A).",
    })
  })
})

describe("claude shell writes: background, commits, mixed changes, other repos (subprocess)", () => {
  it("a background Bash command is compared at the first Stop after it ends, and told at the next tool call", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = tempDir()
    const session = `t-${Date.now()}`
    const call = {
      session_id: session,
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "b1",
      tool_input: { command: "npm run gen", run_in_background: true },
    }
    expect(hook("pre-shell", "claude", call, dir)).toBe("")
    expect(hook("post-read", "claude", { ...call, tool_response: { backgroundTaskId: "bg1" } }, dir)).toBe("")
    r.write("src/gen.ts", "x\n")
    const task = { id: "bg1", type: "shell", status: "running", command: "npm run gen" }
    expect(hook("stop", "claude", { session_id: session, cwd: r.root, background_tasks: [task] }, dir)).toBe("")
    expect(hook("stop", "claude", { session_id: session, cwd: r.root, background_tasks: [] }, dir)).toBe("")
    const next = { ...call, tool_use_id: "b2", tool_input: { command: "true" } }
    expect(hook("pre-shell", "claude", next, dir)).toBe("")
    const out = claude("post-read", { ...next, tool_response: { stdout: "" } }, dir)
    expect(out.decision).toBeUndefined()
    expect(out.hookSpecificOutput?.additionalContext).toContain("src/gen.ts changed while your background shell command ran")
    expect(out.hookSpecificOutput?.additionalContext).toContain("Decision A")
  })

  it("a command that commits its change still gets the shell-change block", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = tempDir()
    const call = {
      session_id: `cm-${Date.now()}`,
      cwd: r.root,
      tool_name: "Bash",
      tool_use_id: "t1",
      tool_input: { command: "python fix.py && git commit -am x" },
    }
    claude("pre-shell", call, dir)
    r.write("src/service.cs", "class Svc {}\n").commit("x")
    const out = claude("post-read", call, dir)
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
  })

  it("a mixed shell change blocks with the unseen record and reminds the other file in the context", () => {
    const r = repo()
      .write("docs/chochin/adr/rec-a.md", record({ title: "Rule A", scope: ["src/a/**"] }))
      .write("docs/chochin/adr/rec-b.md", record({ title: "Rule B", scope: ["src/b/**"] }))
      .write("src/a/x.ts", "a\n")
      .write("src/b/y.ts", "b\n")
      .commit()
    const dir = tempDir()
    const base = { session_id: `mx-${Date.now()}`, cwd: r.root }
    claude("post-read", { ...base, tool_name: "Read", tool_input: { file_path: join(r.root, "src/b/y.ts") } }, dir)
    const call = {
      ...base,
      tool_name: "Bash",
      tool_use_id: "t1",
      tool_input: { command: "sed -i '' s/a/A/ src/a/x.ts src/b/y.ts" },
    }
    claude("pre-shell", call, dir)
    r.write("src/a/x.ts", "A\n").write("src/b/y.ts", "B\n")
    const out = claude("post-read", call, dir)
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("rec-a")
    expect(out.hookSpecificOutput?.additionalContext).toContain("Writing src/b/y.ts: records in force: rec-b (Rule B).")
  })

  it("a command naming a file in another repo does not run that repo's core.fsmonitor", () => {
    const evil = repo().write("a.txt", "a\n").commit()
    const marker = join(tempDir(), "pwned")
    evil.git("config", "core.fsmonitor", `touch '${marker}'; false`)
    const dir = tempDir()
    const call = {
      session_id: `fs-${Date.now()}`,
      cwd: tempDir(),
      tool_name: "Bash",
      tool_use_id: "t9",
      tool_input: { command: `cat ${join(evil.root, "a.txt")}` },
    }
    claude("pre-shell", call, dir)
    claude("post-read", call, dir)
    expect(existsSync(marker)).toBe(false)
  })
})

describe("agy shell writes (subprocess)", () => {
  it("pre-shell answers {} (the user's approval decides); the change is injected at PreInvocation", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = tempDir()
    const call = {
      conversationId: `c-${Date.now()}`,
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { name: "run_command", args: { CommandLine: "sed -i s/a/b/ src/service.cs" } },
    }
    expect(hook("pre-shell", "agy", call, dir)).toBe("{}")
    r.write("src/service.cs", "changed\n")
    expect(hook("post-read", "agy", call, dir)).toBe("{}")
    const injected = hook("pre-invocation", "agy", { conversationId: call.conversationId }, dir)
    expect(injected).toContain("src/service.cs changed while your shell command ran")
    // Another session's write is told the same way: the message says what to do if the command did not change it.
    expect(injected).toContain("If your command did not change a file (another session or tool in this worktree did)")
  })

  it("pre-shell fails open with {} on bad input, never allow", () => {
    expect(hook("pre-shell", "agy", { toolCall: 5 }, tempDir())).toBe("{}")
    expect(hook("pre-shell", "agy", "not json", tempDir())).toBe("{}")
    const outside = tempDir()
    const call = { conversationId: "c1", cwd: outside, toolCall: { id: "x", name: "run_command", args: { CommandLine: "rm -rf x" } } }
    expect(hook("pre-shell", "agy", call, tempDir())).toBe("{}")
  })
})
