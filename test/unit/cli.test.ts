import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

describe("cli", () => {
  it.each<[string[]]>([[[]], [["frobnicate"]], [["list", "--bogus"]], [["refs"]], [["for"]]])(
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
