import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, PLUGIN_DIR, makeRepo, record, runBundle, type RepoFixture } from "../fixture.ts"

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

function runHook(name: string, stdin: string, extraArgs: readonly string[] = [], stateDir = tempDir()): string {
  return execFileSync("node", [BUNDLE_PATH, "hook", name, ...extraArgs], {
    input: stdin,
    env: { ...process.env, CHOCHIN_STATE_DIR: stateDir },
    encoding: "utf8",
  })
}

function sessionLockPath(stateDir: string, scopeKey: string): string {
  const file = new FileSessionStore(stateDir).sessionFilePath(scopeKey)
  if (!file) throw new Error(`expected state directory for ${scopeKey}`)
  return `${file}.lock`
}

interface ClaudeHookOutput {
  hookSpecificOutput?: {
    hookEventName?: string
    permissionDecision?: string
    permissionDecisionReason?: string
    additionalContext?: string
  }
  decision?: string
  reason?: string
}

describe("claude hooks (subprocess)", () => {
  it("pre-edit emits a PreToolUse deny with the records as the reason", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const payload = JSON.stringify({
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_input: { file_path: join(r.root, "src/service.cs") },
    })
    const out = JSON.parse(runHook("pre-edit", payload)) as ClaudeHookOutput
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PreToolUse", permissionDecision: "deny" })
    expect(out.hookSpecificOutput?.permissionDecisionReason).toContain("a  [accepted]")
  })

  it.each([
    "not json",
    "null",
    "123",
    '"x"',
    "[]",
    JSON.stringify({ cwd: "/nonexistent", tool_input: { file_path: "/nonexistent/x" } }),
  ])("pre-edit fails open on bad input %#", (stdin) => {
    expect(runHook("pre-edit", stdin)).toBe("")
  })

  it("post-read emits PostToolUse additionalContext", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const payload = JSON.stringify({
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_name: "Read",
      tool_input: { file_path: join(r.root, "src/service.cs") },
    })
    const out = JSON.parse(runHook("post-read", payload)) as ClaudeHookOutput
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PostToolUse" })
    expect(out.hookSpecificOutput?.additionalContext).toContain("a  [accepted]")
  })

  it("post-read fails open on bad input", () => {
    expect(runHook("post-read", "not json")).toBe("")
  })

  it("stop emits a block decision with the reason", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    const out = JSON.parse(runHook("stop", JSON.stringify({ cwd: r.root }))) as ClaudeHookOutput
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("scope glob matches no file")
  })

  it("stop fails open on bad input", () => {
    expect(runHook("stop", "not json")).toBe("")
  })

  it("session-start is silent outside any ADR repo", () => {
    expect(runHook("session-start", "{}")).toBe("")
  })

  it("session-start emits SessionStart additionalContext", () => {
    const r = repo()
    const out = JSON.parse(runHook("session-start", JSON.stringify({ cwd: r.root, source: "startup" }))) as ClaudeHookOutput
    expect(out.hookSpecificOutput?.hookEventName).toBe("SessionStart")
    expect(out.hookSpecificOutput?.additionalContext).toContain("records in docs/chochin/adr/")
  })

  it.skipIf(process.platform === "win32")("runs the bundle in a shell that sources CLAUDE_ENV_FILE", () => {
    const file = join(tempDir(), "env.sh")
    execFileSync("node", [BUNDLE_PATH, "hook", "session-start"], {
      input: "{}",
      env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_DIR, CLAUDE_ENV_FILE: file, CHOCHIN_STATE_DIR: tempDir() },
    })
    expect(execFileSync("sh", ["-c", `. '${file}' && chochin help`], { encoding: "utf8" })).toContain("search <text>")
  })
})

describe("agy hooks fail-open (subprocess)", () => {
  it.each<[string, string]>([
    ["pre-edit", '{"decision":"allow"}'],
    ["stop", '{"decision":"allow"}'],
    ["session-start", "{}"],
    ["post-read", "{}"],
    ["pre-invocation", "{}"],
  ])("fails open on bad JSON and non-object JSON for agy %s -> %s", (event, expected) => {
    for (const bad of ["{not json", "null", "123", '"x"', "[]"]) {
      const res = runBundle(["hook", event, "--harness", "agy"], {
        input: bad,
        env: { ...process.env, CHOCHIN_STATE_DIR: tempDir() },
      })
      expect(res.status).toBe(0)
      expect(res.stdout).toBe(expected)
    }
  })

  it("fails open cleanly on session lock timeout for both claude and agy", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
    const state = tempDir()
    const key = "locked-session"
    mkdirSync(sessionLockPath(state, key))

    const claudeRes = runBundle(["hook", "pre-edit", "--harness", "claude"], {
      input: JSON.stringify({
        session_id: key,
        cwd: r.root,
        tool_input: { file_path: join(r.root, "src/service.cs") },
      }),
      env: { ...process.env, CHOCHIN_STATE_DIR: state },
    })
    expect(claudeRes.status).toBe(0)
    expect(claudeRes.stdout).toBe("")

    const agyEditRes = runBundle(["hook", "pre-edit", "--harness", "agy"], {
      input: JSON.stringify({
        conversationId: key,
        workspacePaths: [r.root],
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
      }),
      env: { ...process.env, CHOCHIN_STATE_DIR: state },
    })
    expect(agyEditRes.status).toBe(0)
    expect(agyEditRes.stdout).toBe('{"decision":"allow"}')

    const agyReadRes = runBundle(["hook", "post-read", "--harness", "agy"], {
      input: JSON.stringify({
        conversationId: key,
        workspacePaths: [r.root],
        toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
      }),
      env: { ...process.env, CHOCHIN_STATE_DIR: state },
    })
    expect(agyReadRes.status).toBe(0)
    expect(agyReadRes.stdout).toBe("{}")
  })
})
