// What each adapter tells the engine about its harness (Windows on Claude Code, SubagentStart), and which rules count
// as loaded natively (a content-mode Grep is not a file opened whole; agy's `glob:` field).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, claudeContext, defineCommand, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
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

const ALIAS = "`chochin` is not a command in this shell"

describe("Claude Code on Windows", () => {
  const env = { CLAUDE_PLUGIN_ROOT: "C:\\Users\\v\\.claude\\plugins\\chochin" }

  it("writes nothing to CLAUDE_ENV_FILE, so PowerShell keeps the session's variables", () => {
    const file = join(stateDir(), "env.sh")
    writeFileSync(file, "export FOO=bar\n")
    defineCommand({ ...env, CLAUDE_ENV_FILE: file }, undefined, "win32")
    expect(readFileSync(file, "utf8")).toBe("export FOO=bar\n")
  })

  it("tells the agent to run the bundle with node, from CLAUDE_PLUGIN_ROOT, and says what `chochin` stands for", () => {
    const ctx = claudeContext({ platform: "win32", env })
    expect(ctx.cliCmd).toBe('node "C:\\Users\\v\\.claude\\plugins\\chochin\\lib\\chochin.mjs"')
    expect(ctx.cliOnPath).toBe(false)
    const r = repo()
    const out = new ClaudeAdapter({ stateDir: stateDir(), platform: "win32", env }).handle("session-start", {
      session_id: "s",
      cwd: r.root,
    })
    const text = (JSON.parse(out) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput
      .additionalContext
    expect(text).toContain('`node "C:\\Users\\v\\.claude\\plugins\\chochin\\lib\\chochin.mjs" search <topic>`')
    expect(text).toContain(
      `${ALIAS}: wherever chochin's output or the chochin:maintain skill says \`chochin <args>\`, run \`node "C:\\Users\\v\\.claude\\plugins\\chochin\\lib\\chochin.mjs" <args>\`.`,
    )
  })

  it.each(["darwin", "linux"])("is unchanged on %s: the function line, `chochin`, no alias", (platform) => {
    const file = join(stateDir(), "env.sh")
    defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/plugin", CLAUDE_ENV_FILE: file }, undefined, platform)
    expect(readFileSync(file, "utf8")).toBe(`chochin() { node '/p/plugin/lib/chochin.mjs' "$@"; }\n`)
    const ctx = claudeContext({ platform, env: { CLAUDE_PLUGIN_ROOT: "/p/plugin" } })
    expect(ctx).toMatchObject({ cliCmd: "chochin", cliOnPath: true })
    const r = repo()
    const out = new ClaudeAdapter({ stateDir: stateDir(), platform, env: {} }).handle("session-start", {
      session_id: "s",
      cwd: r.root,
    })
    expect(out).toContain("`chochin search <topic>`")
    expect(out).not.toContain(ALIAS)
  })
})

describe("SubagentStart (Claude Code)", () => {
  it("gives a subagent the session orientation as additionalContext, clearing no state", () => {
    const r = repo().write("src/a.ts", "x\n").commit()
    r.write("docs/chochin/adr/a.md", "---\nstatus: accepted\ndate: 2026-10-01\ntags: [api]\nscope: [\"src/**\"]\n---\n\n# A\n\n## Context\n\nc.\n\n## Decision\n\nd.\n\n## Why\n\nw.\n\n## Consequences\n\nc.\n\n## Reuse\n\nr.\n")
    const dir = stateDir()
    const adapter = (): ClaudeAdapter => new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} })
    const read = (agent?: string): string =>
      adapter().handle("post-read", {
        session_id: "s",
        agent_id: agent,
        cwd: r.root,
        tool_name: "Read",
        tool_input: { file_path: join(r.root, "src/a.ts") },
        tool_response: {},
      } satisfies ClaudeHookInput)
    expect(read("sub")).toContain("docs/chochin/adr/a.md")

    const out = JSON.parse(
      adapter().handle("subagent-start", { session_id: "s", agent_id: "sub", cwd: r.root }),
    ) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } }
    expect(out.hookSpecificOutput.hookEventName).toBe("SubagentStart")
    expect(out.hookSpecificOutput.additionalContext).toContain("do not list or pre-read all records up front")
    expect(out.hookSpecificOutput.additionalContext).toContain("chochin:maintain skill")
    // Nothing was cleared: the subagent is not told the same record again.
    expect(read("sub")).toBe("")
  })

  it("is silent outside an opted-in repo, and agy has no such event", () => {
    const dir = stateDir()
    expect(new ClaudeAdapter({ stateDir: dir }).handle("subagent-start", { session_id: "s", cwd: dir })).toBe("")
    expect(new AgyAdapter({ stateDir: dir }).handle("subagent-start", { conversationId: "c", cwd: dir })).toBe("{}")
  })
})

describe(".claude/rules after a content-mode Grep (a file seen in part)", () => {
  const rules = (r: RepoFixture): RepoFixture =>
    r
      .write("src/a.ts", "export const useAuth = 1\n")
      .write("src/b.ts", "export const useAuth = 2\n")
      .write(".claude/rules/api.md", '---\npaths: ["src/**"]\n---\n# API rule\n\nAlways validate input.\n')
      .write(".agents/rules/style.md", "---\ntrigger: glob\nglobs: src/**\n---\n# Style rule\n\nUse tabs.\n")
      .commit()

  const context = (out: string): string =>
    out ? ((JSON.parse(out) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput?.additionalContext ?? "") : ""

  it("Grep and a Bash grep give the same compact rule lines, and a later Read tells nothing twice", () => {
    const r = rules(repo())
    const compact = [
      "--- .claude/rules/api.md: API rule (read this rule file before changing what it covers)",
      "--- .agents/rules/style.md: Style rule (read this rule file before changing what it covers)",
    ]
    const results: string[][] = []
    for (const via of ["grep", "bash"] as const) {
      const dir = stateDir()
      const adapter = (): ClaudeAdapter => new ClaudeAdapter({ stateDir: dir, platform: "darwin", env: {} })
      const base = { session_id: "s", cwd: r.root }
      let out: string
      if (via === "grep") {
        const content = `${r.root}/src/a.ts:1:export const useAuth = 1\n${r.root}/src/b.ts:1:export const useAuth = 2`
        out = adapter().handle("post-read", {
          ...base,
          tool_name: "Grep",
          tool_input: { path: join(r.root, "src"), output_mode: "content" },
          tool_response: { mode: "content", content, filenames: [], numLines: 2 },
        })
      } else {
        const call = { ...base, tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "grep -rn useAuth src" } }
        adapter().handle("pre-shell", call)
        pastClockSlack()
        out = adapter().handle("post-read", {
          ...call,
          tool_response: { stdout: "src/a.ts:1:export const useAuth = 1\nsrc/b.ts:1:export const useAuth = 2\n" },
        })
      }
      const lines = context(out).split("\n").slice(1)
      results.push(lines)
      expect(lines).toEqual(compact)
      // The Read: Claude Code loads api.md itself (marked silently); style.md's full text, once.
      const read = context(
        adapter().handle("post-read", { ...base, tool_name: "Read", tool_input: { file_path: join(r.root, "src/a.ts") } }),
      )
      expect(read).toContain("--- .agents/rules/style.md\n# Style rule\n\nUse tabs.")
      expect(read).not.toContain("api.md")
      expect(
        context(
          adapter().handle("post-read", { ...base, tool_name: "Read", tool_input: { file_path: join(r.root, "src/b.ts") } }),
        ),
      ).toBe("")
    }
    expect(results[0]).toEqual(results[1])
  })
})

describe(".agents/rules with `glob:` (agy accepts it beside `globs:`)", () => {
  it("briefs the rule on a read of a matching file", () => {
    const r = repo()
      .write("src/api/x.ts", "x\n")
      .write(".agents/rules/api.md", "---\ntrigger: glob\nglob: src/api/**\n---\n# API\n\nValidate.\n")
      .commit()
    const out = new ClaudeAdapter({ stateDir: stateDir(), platform: "darwin", env: {} }).handle("post-read", {
      session_id: "s",
      cwd: r.root,
      tool_name: "Read",
      tool_input: { file_path: join(r.root, "src/api/x.ts") },
    })
    expect(out).toContain(".agents/rules/api.md")
    expect(out).toContain("Validate.")
  })
})

describe("agy with no cwd and no workspacePaths (a conversation with no workspace)", () => {
  // The hook process runs in the plugin folder on agy; here it runs in chochin's own repo, which uses chochin, so a
  // relative path resolved against the process's cwd would pause or brief on chochin's records.
  const run = (dir: string, event: "pre-edit" | "pre-shell" | "post-read" | "pre-invocation", input: object): string =>
    new AgyAdapter({ stateDir: dir }).handle(event, { conversationId: "nows", cwd: "", workspacePaths: [], ...input })

  it("a relative path names nothing: no pause, no read briefing, no shell read", () => {
    const dir = stateDir()
    const rel = "src/hooks/engine.ts"
    expect(run(dir, "pre-edit", { toolCall: { name: "edit_file", args: { Path: rel } } })).toBe('{"decision":"allow"}')
    run(dir, "post-read", { toolCall: { name: "read_file", args: { Path: rel } } })
    const call = { toolCall: { id: "c1", name: "run_command", args: { CommandLine: `cat ${rel}` } } }
    run(dir, "pre-shell", call)
    run(dir, "post-read", { ...call, result: "Command exited with code 0.\nCommand output:\nx\n" })
    expect(run(dir, "pre-invocation", {})).toBe("{}")
  })

  it("an absolute path still resolves: the edit pauses on its records", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Rule A", scope: ["src/**"] })).commit()
    const out = JSON.parse(
      run(stateDir(), "pre-edit", { toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } } }),
    ) as { decision: string; reason?: string }
    expect(out.decision).toBe("deny")
    expect(out.reason).toContain("Rule A")
  })
})
