import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record, runBundle, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function tempStateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-cli-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

interface ClaudeStartOutput {
  hookSpecificOutput: {
    hookEventName: string
    additionalContext: string
  }
}

interface AgyStartOutput {
  injectSteps: Array<{ systemMessage: { systemMessage: string } }>
}

interface AgyEditOutput {
  decision: string
  reason?: string
}

describe("cli bundle", () => {
  it("runs as a script and sets exit code 1 on lint error", () => {
    const r = repo().write("src/a.ts", "// ADR ghost: why\n")
    const res = runBundle(["lint"], { cwd: r.root })
    expect(res.status).toBe(1)
  })

  it("prints usage and exits 0 on help", () => {
    const res = runBundle(["help"])
    expect(res.status).toBe(0)
    expect(res.stdout).toContain("Usage: chochin [-C <dir>] <command>")
  })
})

describe("cli hook command", () => {
  function runHookCli(args: readonly string[], stdin = "{}", stateDir = tempStateDir()) {
    return runBundle(["hook", ...args], {
      input: stdin,
      env: { ...process.env, CHOCHIN_STATE_DIR: stateDir },
    })
  }

  it("exits 1 with known event names on an unknown hook", () => {
    const res = runHookCli(["nope"])
    expect(res.status).toBe(1)
    expect(res.stderr).toContain(
      'Unknown hook "nope"; expected one of: session-start, subagent-start, pre-edit, pre-shell, post-read, post-failure, shell-denied, pre-invocation, stop',
    )
  })

  it("exits 1 with known harness names on an unknown harness", () => {
    const res = runHookCli(["session-start", "--harness", "bogus"])
    expect(res.status).toBe(1)
    expect(res.stderr).toContain('Unknown harness "bogus"; expected one of: claude, agy')
  })

  it("exits 1 on an unknown hook flag", () => {
    const res = runHookCli(["session-start", "--nope"])
    expect(res.status).toBe(1)
    expect(res.stderr).not.toBe("")
  })

  it("executes a valid claude hook (default and explicit --harness claude)", () => {
    const r = repo()
    const payload = JSON.stringify({ cwd: r.root, source: "startup" })
    for (const args of [["session-start"], ["session-start", "--harness", "claude"]]) {
      const res = runHookCli(args, payload)
      expect(res.status).toBe(0)
      const out = JSON.parse(res.stdout) as ClaudeStartOutput
      expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "SessionStart" })
      expect(out.hookSpecificOutput.additionalContext).toContain("records in docs/chochin/adr/")
    }
  })

  it("executes a valid agy hook via --harness agy", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "A" }))
    const startRes = runHookCli(["session-start", "--harness", "agy"], JSON.stringify({ workspacePaths: [r.root] }))
    expect(startRes.status).toBe(0)
    const startOut = JSON.parse(startRes.stdout) as AgyStartOutput
    expect(startOut.injectSteps).toHaveLength(1)
    expect(startOut.injectSteps[0].systemMessage.systemMessage).toContain("records in docs/chochin/adr/")

    const editRes = runHookCli(
      ["pre-edit", "--harness", "agy"],
      JSON.stringify({
        conversationId: `cli-agy-${Date.now()}`,
        workspacePaths: [r.root],
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
      }),
    )
    expect(editRes.status).toBe(0)
    const editOut = JSON.parse(editRes.stdout) as AgyEditOutput
    expect(editOut.decision).toBe("deny")
    expect(editOut.reason).toContain("a  [accepted]")
  })
})
