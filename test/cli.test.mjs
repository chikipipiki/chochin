// @ts-check
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record } from "./fixture.mjs"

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
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url))
    let status = 0
    try {
      execFileSync("node", [cli, "lint"], { cwd: r.root, stdio: "pipe" })
    } catch (e) {
      status = /** @type {{ status: number }} */ (e).status
    }
    expect(status).toBe(1)
  })

  it("show prints each record in full after its file path", () => {
    const r = repo().write("docs/adr/a.md", record()).write("docs/adr/b.md", record())
    const { code, out } = r.cli("show", "a", "b")
    expect(code).toBe(0)
    expect(out).toBe(`docs/adr/a.md:\n${record().trimEnd()}\n\ndocs/adr/b.md:\n${record().trimEnd()}`)
  })

  it("show names a missing slug and points at search", () => {
    const { code, err } = repo().cli("show", "ghost")
    expect(code).toBe(1)
    expect(err).toBe("no record named ghost; chochin search <what it's about> finds records by what they say")
  })
})
