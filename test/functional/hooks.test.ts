import { execFileSync, spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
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

describe("claude reads by Grep and PowerShell (subprocess)", () => {
  const claudeHook = (name: string, payload: unknown): string =>
    runHook(name, JSON.stringify(payload), ["--harness", "claude"])

  it("a content-mode Grep briefs the files in its output lines", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const call = {
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_name: "Grep",
      tool_use_id: "g1",
      tool_input: { pattern: "Delete", output_mode: "content", "-n": true },
      tool_response: { mode: "content", numFiles: 0, filenames: [], content: "src/service.cs:2:  void DeleteAsync() {}" },
    }
    const out = JSON.parse(claudeHook("post-read", call)) as ClaudeHookOutput
    expect(out.hookSpecificOutput?.additionalContext).toContain("a  [accepted]  Decision A")
  })

  it("a PowerShell Get-Content briefs, and a malformed Grep response fails open", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const ps = {
      session_id: `t-${Date.now()}`,
      cwd: r.root,
      tool_name: "PowerShell",
      tool_use_id: "p1",
      tool_input: { command: "Get-Content src/service.cs" },
    }
    const out = JSON.parse(claudeHook("post-read", ps)) as ClaudeHookOutput
    expect(out.hookSpecificOutput?.additionalContext).toContain("Decision A")
    const bad = { ...ps, tool_name: "Grep", tool_input: { output_mode: "content" }, tool_response: { content: 42 } }
    expect(claudeHook("post-read", bad)).toBe("")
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

describe("FileSessionStore multi-process lock contention (subprocess)", () => {
  it("preserves every update under concurrent multi-process FileSessionStore.update lock contention", async () => {
    const dir = tempDir()
    const store = new FileSessionStore(dir)
    const key = "concurrent-mp-agent"
    const workers = 3
    const iterations = 8
    const stateModuleUrl = pathToFileURL(resolve("src/hooks/state.ts")).href
    const workerScript = `
      import { FileSessionStore } from ${JSON.stringify(stateModuleUrl)};
      const [dir, key, workerId, countStr] = process.argv.slice(1);
      const store = new FileSessionStore(dir);
      const count = Number(countStr);
      for (let i = 0; i < count; i++) {
        store.update(key, (state) => {
          state.shown.push(\`w\${workerId}:\${i}\`);
        });
      }
    `

    const runWorker = (workerId: number): Promise<void> =>
      new Promise((res, rej) => {
        const child = spawn(
          process.execPath,
          ["--import", "tsx", "--input-type=module", "-e", workerScript, dir, key, String(workerId), String(iterations)],
          { stdio: ["ignore", "pipe", "pipe"] },
        )
        let stderr = ""
        child.stderr.on("data", (chunk: Buffer) => {
          stderr += chunk.toString("utf8")
        })
        child.on("error", rej)
        child.on("close", (code) => {
          if (code === 0) res()
          else rej(new Error(`worker ${workerId} exited with ${code}: ${stderr}`))
        })
      })

    await Promise.all(Array.from({ length: workers }, (_, idx) => runWorker(idx)))

    const finalShown = store.read(key).shown
    expect(finalShown).toHaveLength(workers * iterations)
    expect(new Set(finalShown).size).toBe(workers * iterations)
  })
})
