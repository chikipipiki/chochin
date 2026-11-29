import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

const lintErrors = (r: RepoFixture): string[] =>
  r.cli("lint").err.split("\n").filter((l) => l.startsWith("error"))

const UNDECIDED = `---
status: undecided
date: 2026-01-01
tags: [api]
---

# Which CDN

## Context

CloudFront or Cloudflare. More.

## Options

- CloudFront
- Cloudflare

## Current state

A Cloudflare client and a stub.

## Related

Elsewhere.
`

describe("set", () => {
  it("replaces tags, scope and exemplars, keeping other fields and the body", () => {
    const r = repo().write(
      "docs/chochin/adr/a.md",
      record({ extraFm: "# a comment\nsupersedes: []", decision: "Each batch checks the token. Then more." }),
    )
    const { code, out } = r.cli(
      "set",
      "a",
      "--tags",
      "auth,batching",
      "--scope",
      "src/**",
      "--scope",
      "src/*.cs",
      "--exemplar",
      "src/service.cs#DeleteAsync",
      "--exemplar",
      "src/service.cs",
    )
    expect(code).toBe(0)
    expect(out.split("\n").at(-1)).toBe("a: set tags, scope, exemplars")
    const text = r.read("docs/chochin/adr/a.md")
    expect(text).toContain("tags: [auth, batching]")
    expect(text).toContain("scope:\n  - src/**\n  - src/*.cs\n")
    expect(text).toContain("exemplars:\n  - {path: src/service.cs, symbol: DeleteAsync}\n  - {path: src/service.cs}\n")
    expect(text).toContain("# a comment\nsupersedes: []")
    expect(text.endsWith("## Reuse\n\nThe thing.\n")).toBe(true)
    expect(lintErrors(r)).toEqual([])
  })

  it("keeps a long exemplar on one line", () => {
    const long = "src/a-very/long/path/that/goes/past/the/eighty/column/line/width/Service.cs"
    const r = repo().write(long, "void DeleteAsync() {}\n").write("docs/chochin/adr/a.md", record())
    expect(r.cli("set", "a", "--exemplar", `${long}#DeleteAsync`).code).toBe(0)
    expect(r.read("docs/chochin/adr/a.md")).toContain(`  - {path: ${long}, symbol: DeleteAsync}\n`)
  })

  it("resolves an exemplar path from the current directory", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const out = r.cli("set", "a", "--exemplar", "./src/service.cs#Service")
    expect(out.code).toBe(0)
    expect(r.read("docs/chochin/adr/a.md")).toContain("{path: src/service.cs, symbol: Service}")
  })

  it("clears exemplars", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ exemplars: "exemplars:\n  - { path: src/service.cs }" }))
    expect(r.cli("set", "a", "--no-exemplars").code).toBe(0)
    expect(r.read("docs/chochin/adr/a.md")).toContain("exemplars: []")
  })

  it("validates everything before writing anything", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const before = r.read("docs/chochin/adr/a.md")
    const { code, err } = r.cli(
      "set",
      "a",
      "--tags",
      "jwt",
      "--scope",
      "nowhere/**",
      "--exemplar",
      "src/service.cs#Missing",
    )
    expect(code).toBe(1)
    expect(err.split("\n")).toEqual([
      'unknown tag "jwt"; it is a keyword of: access-control, auth',
      "scope glob matches no file: nowhere/**",
      "exemplar symbol Missing not found in src/service.cs",
    ])
    expect(r.read("docs/chochin/adr/a.md")).toBe(before)
  })

  it("--tags prints the ranking with what each tag covers", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ decision: "A JWT token is refused at this route." }))
    const { code, out } = r.cli("set", "a", "--tags", "auth")
    expect(code).toBe(0)
    expect(out.split("\n")).toEqual([
      "Tags ranked for a, by the words of theirs it uses:",
      "  auth  2  jwt, token",
      "      covers: who the caller is",
      "  access-control  1  jwt",
      "      covers: who may do what",
      "  api  1  route",
      "      covers: HTTP surfaces",
      "a: set tags",
    ])
  })

  it("warns (without blocking) when none of a tag's words appear in the record, until the word is added", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ decision: "Every request is signed. Then more." }))
    const warned = r.cli("set", "a", "--tags", "auth")
    expect(warned.code).toBe(0)
    expect(warned.err).toBe(
      'warn: tag "auth": none of its words appear in the record; if it fits, consider adding a word the record uses: chochin tags edit auth --add <word>',
    )
    expect(r.read("docs/chochin/adr/a.md")).toContain("tags: [auth]")
    expect(r.cli("tags", "edit", "auth", "--add", "signed").code).toBe(0)
    const clean = r.cli("set", "a", "--tags", "auth")
    expect(clean.code).toBe(0)
    expect(clean.err).toBe("")
  })

  it("refuses more than 3 tags and needs a field", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(r.cli("set", "a", "--tags", "api,auth,batching,access-control").code).toBe(1)
    expect(r.cli("set", "a").code).toBe(2)
    expect(r.cli("set", "a", "--exemplar", "src/service.cs", "--no-exemplars").code).toBe(2)
    expect(r.cli("set", "missing", "--tags", "api").code).toBe(1)
  })

  it('clears the tags with --tags "", leaving lint to ask for one', () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(r.cli("set", "a", "--tags", "").code).toBe(0)
    expect(r.read("docs/chochin/adr/a.md")).toContain("tags: []")
    expect(lintErrors(r)).toEqual(["error  docs/chochin/adr/a.md: needs 1–3 tags, has 0"])
  })

  it("says to repeat --scope when one flag is given several globs", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const { code, err } = r.cli("set", "a", "--scope", "src/**", "src/*.cs")
    expect(code).toBe(1)
    expect(err).toBe("--scope and --exemplar take one value each: repeat the flag for every glob or exemplar")
  })

  it('rejects an empty scope glob cleanly on --scope "" without throwing', () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const before = r.read("docs/chochin/adr/a.md")
    const { code, err } = r.cli("set", "a", "--scope", "")
    expect(code).toBe(1)
    expect(err).toBe("scope glob cannot be empty")
    expect(r.read("docs/chochin/adr/a.md")).toBe(before)
  })
})

describe("deprecate", () => {
  it.each<[string, string]>([
    ["accepted", record()],
    ["undecided", UNDECIDED],
  ])("deprecates an %s record with a reason", (_, text) => {
    const r = repo().write("docs/chochin/adr/a.md", text)
    expect(r.cli("deprecate", "a", "--reason", "The CDN layer was removed.").code).toBe(0)
    const after = r.read("docs/chochin/adr/a.md")
    expect(after).toContain("status: deprecated")
    expect(after.endsWith("\n\n## Deprecated\n\n2026-10-02: The CDN layer was removed.\n")).toBe(true)
    expect(lintErrors(r)).toEqual([])
  })

  it("needs a reason and refuses a superseded or deprecated record", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
      .write("docs/chochin/adr/gone.md", record({ status: "deprecated" }))
    expect(r.cli("deprecate", "new").code).toBe(2)
    expect(r.cli("deprecate", "old", "--reason", "x").code).toBe(1)
    expect(r.cli("deprecate", "gone", "--reason", "x").code).toBe(1)
  })
})

describe("resolve", () => {
  it("turns an undecided record into an accepted template that lints once written", () => {
    const r = repo().write("docs/chochin/adr/cdn.md", UNDECIDED)
    expect(r.cli("resolve", "cdn").code).toBe(0)
    const text = r.read("docs/chochin/adr/cdn.md")
    expect(text).toContain("status: accepted\ndate: 2026-10-02\ntags: [api]\nsupersedes: []\nsuperseded-by: null\n")
    const headings = text.split("\n").filter((l) => l.startsWith("#"))
    expect(headings).toEqual([
      "# Which CDN",
      "## Context",
      "## Decision",
      "## Why",
      "## Consequences",
      "## Reuse",
      "## Options considered",
      "### Interim state before the decision",
      "## Related",
    ])
    expect(text).toContain("## Context\n\nCloudFront or Cloudflare. More.\n\n## Decision\n\n<!--")
    expect(text).toContain(
      "## Options considered\n\n- CloudFront\n- Cloudflare\n\n### Interim state before the decision\n\nA Cloudflare client and a stub.\n\n## Related",
    )

    expect(lintErrors(r)).toEqual(
      expect.arrayContaining([
        "error  docs/chochin/adr/cdn.md: ## Decision is empty",
        "error  docs/chochin/adr/cdn.md: scope must list at least one glob",
      ]),
    )
    r.write("docs/chochin/adr/cdn.md", r.read("docs/chochin/adr/cdn.md").replace(/<!--[\s\S]*?-->/g, "Written."))
    r.cli("set", "cdn", "--scope", "src/**")
    expect(lintErrors(r)).toEqual([])
  })

  it("refuses a record that isn't undecided", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(r.cli("resolve", "a").code).toBe(1)
    expect(r.cli("resolve", "missing").code).toBe(1)
  })

  it("keeps frontmatter keys in canonical order after resolve and set", () => {
    const r = repo().write("docs/chochin/adr/q.md", record({ status: "undecided" }))
    r.cli("resolve", "q")
    expect(r.cli("set", "q", "--scope", "src/**").code).toBe(0)
    const keys = r.read("docs/chochin/adr/q.md").split("---")[1].match(/^[a-z-]+(?=:)/gm)
    expect(keys).toEqual(["status", "date", "tags", "scope", "supersedes", "superseded-by"])
  })
})
