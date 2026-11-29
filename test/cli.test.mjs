// @ts-check
import { execFileSync, spawnSync } from "node:child_process"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record } from "./fixture.mjs"

const CLI = fileURLToPath(new URL("../src/cli/index.mjs", import.meta.url))

/** @type {ReturnType<typeof makeRepo>[]} */
const repos = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo() {
  const r = makeRepo()
  repos.push(r)
  return r
}

describe("cli", () => {
  it.each([[[]], [["frobnicate"]], [["list", "--bogus"]], [["refs"]], [["for"]]])(
    "exits 2 with usage text on %j",
    (argv) => {
      const { code, err } = repo().cli(...argv)
      expect(code).toBe(2)
      expect(err).toContain("Usage: chochin [-C <dir>] <command>")
    },
  )

  it("prints usage on help", () => {
    expect(repo().cli("help")).toMatchObject({ code: 0, out: expect.stringContaining("Usage:") })
  })

  it("runs as a script and sets the exit code", () => {
    const r = repo().write("src/a.ts", "// ADR ghost: why\n")
    const cli = fileURLToPath(new URL("../src/cli/index.mjs", import.meta.url))
    let status = 0
    try {
      execFileSync("node", [cli, "lint"], { cwd: r.root, stdio: "pipe" })
    } catch (e) {
      status = /** @type {{ status: number }} */ (e).status
    }
    expect(status).toBe(1)
  })

  it("show prints each record in full after its file path", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).write("docs/chochin/adr/b.md", record())
    const { code, out } = r.cli("show", "a", "b")
    expect(code).toBe(0)
    expect(out).toBe(`docs/chochin/adr/a.md:\n${record().trimEnd()}\n\ndocs/chochin/adr/b.md:\n${record().trimEnd()}`)
  })

  it("show names a missing slug and points at search", () => {
    const { code, err } = repo().cli("show", "ghost")
    expect(code).toBe(1)
    expect(err).toBe("no record named ghost; chochin search <what it's about> finds records by what they say")
  })
})

describe("cli hook command", () => {
  /** @param {string[]} args @param {string} [stdin] */
  function runHookCli(args, stdin = "{}") {
    return spawnSync("node", [CLI, "hook", ...args], { input: stdin, encoding: "utf8" })
  }

  it("exits 1 with known event names on an unknown hook", () => {
    const res = runHookCli(["nope"])
    expect(res.status).toBe(1)
    expect(res.stderr).toContain('Unknown hook "nope"; expected one of: session-start, pre-edit, post-read, pre-invocation, stop')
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
      const out = JSON.parse(res.stdout)
      expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "SessionStart" })
      expect(out.hookSpecificOutput.additionalContext).toContain("records in docs/chochin/adr/")
    }
  })

  it("executes a valid agy hook via --harness agy", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "A" }))
    const startRes = runHookCli(["session-start", "--harness", "agy"], JSON.stringify({ workspacePaths: [r.root] }))
    expect(startRes.status).toBe(0)
    const startOut = JSON.parse(startRes.stdout)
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
    const editOut = JSON.parse(editRes.stdout)
    expect(editOut.decision).toBe("deny")
    expect(editOut.reason).toContain("a  [accepted]")
  })
})
