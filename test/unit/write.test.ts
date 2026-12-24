import { afterEach, describe, expect, it } from "vitest"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

function fillIn(text: string): string {
  return text.replace("scope: []", "scope: [src/**]").replace(/<!--[\s\S]*?-->/g, "Filled in for the route.")
}

describe("new", () => {
  it.each(["accepted", "undecided"])("writes a %s template that lints once filled in", (status) => {
    const r = repo()
    const { code, out } = r.cli("new", "response-caching", "--status", status)
    expect(code).toBe(0)
    expect(out).toBe("docs/chochin/adr/response-caching.md")
    const text = r.read(out)
    expect(text).toContain(`status: ${status}\ndate: 2026-10-02\ntags: []`)
    expect(text).toContain("# Response caching")
    expect(r.cli("lint").code).toBe(1)
    r.write(out, fillIn(text))
    expect(r.cli("lint").code).toBe(1)
    expect(r.cli("set", "response-caching", "--tags", "api").code).toBe(0)
    const after = r.cli("lint")
    expect(after.code).toBe(0)
    expect(after.err).not.toContain("error")
  })

  it("refuses an existing slug, a malformed slug and --tags", () => {
    const r = repo().write("docs/chochin/adr/taken.md", record())
    expect(r.cli("new", "taken").code).toBe(1)
    expect(r.cli("new", "Not_A_Slug").code).toBe(1)
    const tagged = r.cli("new", "fresh", "--tags", "api")
    expect(tagged.code).toBe(2)
    expect(tagged.err).toContain("new doesn't take --tags")
    expect(r.cli("list").out).not.toContain("fresh")
  })

  it("names the records its slug's words already find", () => {
    const r = repo()
      .write("docs/chochin/adr/cache-rule.md", record({ title: "Query responses are cached" }))
      .write("docs/chochin/adr/other.md", record({ title: "Something else" }))
    const { code, out } = r.cli("new", "response-caching-of-queries")
    expect(code).toBe(0)
    expect(out.split("\n")).toEqual([
      "docs/chochin/adr/response-caching-of-queries.md",
      "Records that may already cover this; use or supersede one rather than add a second:",
      "  cache-rule  [accepted]  Query responses are cached — Do the thing.",
    ])
  })

  it("names only records carrying a third of the slug's weighted words", () => {
    const r = repo()
      .write("docs/chochin/adr/cache-rule.md", record({ title: "Query responses are cached" }))
      .write("docs/chochin/adr/query-only.md", record({ title: "Query builders" }))
      .write("docs/chochin/adr/other.md", record({ title: "Something else" }))
    // "queries" is in two of three records, "response" and "caching" in one: query-only carries 3·ln 2.5 of a
    // full 6·(ln 4 + ln 4 + ln 2.5), short of a third; cache-rule carries 3 of each.
    const { out } = r.cli("new", "response-caching-of-queries")
    expect(out).toContain("cache-rule")
    expect(out).not.toContain("query-only")
    const one = r.cli("new", "queries").out
    expect(one).toContain("query-only")
    expect(one).toContain("cache-rule")
  })

  it("judges a slug whose words are in every record by its points: a one-record repo names an exact duplicate", () => {
    const r = repo().write("docs/chochin/adr/builders-for-queries.md", record({ title: "Query builders" }))
    expect(r.cli("new", "query-builders").out).toContain("builders-for-queries  [accepted]  Query builders")
    r.write("docs/chochin/adr/query-plans.md", record({ title: "Query plans" }))
    const both = r.cli("new", "queries").out
    expect(both).toContain("builders-for-queries")
    expect(both).toContain("query-plans  [accepted]")
    // A word in every record but only in a lesser section carries a sixth of the full score: not named.
    const mention = repo().write("docs/chochin/adr/plans.md", record({ title: "Plans" }).replace("Because.", "Query plans."))
    expect(mention.cli("new", "queries").out).toBe("docs/chochin/adr/queries.md")
  })

  it("does not flag a single-word hit when the rest of the slug has no matches", () => {
    const r = repo().write(
      "docs/chochin/adr/auth.md",
      record({
        title: "Auth",
        body: "## Context\n\nC.\n\n## Decision\n\nUse auth.\n\n## Why\n\nAuth.\n\n## Consequences\n\nX.\n\n## Reuse\n\nR.\n",
      }),
    )
    const { code, out } = r.cli("new", "auth-oauth2-pkce-refresh")
    expect(code).toBe(0)
    expect(out).toBe("docs/chochin/adr/auth-oauth2-pkce-refresh.md")
  })

  it("--supersedes links the new record to the old one", () => {
    const r = repo().write("docs/chochin/adr/old.md", record())
    expect(r.cli("new", "fresh", "--supersedes", "old").code).toBe(0)
    expect(r.read("docs/chochin/adr/old.md")).toContain("status: superseded")
    expect(r.read("docs/chochin/adr/fresh.md")).toContain("supersedes: [old]")
  })
})

describe("supersede", () => {
  const OLD = `---
# why this exists
status: accepted # in effect
date: 2026-01-01
tags: [api]
scope: [src/**]
supersedes: []
superseded-by: null # set by chochin supersede
---

# Old

## Context

C.

## Decision

D.

## Why

W.

## Consequences

X.

## Reuse

R.
`

  it("writes both sides and keeps field order and comments", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", OLD)
      .write("docs/chochin/adr/new.md", record({ supersedes: [] }))
    expect(r.cli("supersede", "old", "new").code).toBe(0)
    expect(r.read("docs/chochin/adr/old.md")).toBe(
      OLD.replace("status: accepted # in effect", "status: superseded # in effect").replace(
        "superseded-by: null # set by chochin supersede",
        "superseded-by: new # set by chochin supersede",
      ),
    )
    expect(r.read("docs/chochin/adr/new.md")).toContain("supersedes: [old]")
    expect(r.cli("lint")).toMatchObject({ code: 0 })
  })

  it("adds supersedes when the new record has no such field", () => {
    const r = repo().write("docs/chochin/adr/old.md", record()).write("docs/chochin/adr/new.md", record())
    expect(r.cli("supersede", "old", "new").code).toBe(0)
    expect(r.cli("lint")).toMatchObject({ code: 0 })
  })

  it.each<[string, string]>([
    ["undecided", record({ status: "undecided" })],
    ["already superseded", record({ status: "superseded", supersededBy: "other" })],
  ])("exits 1 on an %s record", (_, text) => {
    const r = repo().write("docs/chochin/adr/old.md", text).write("docs/chochin/adr/new.md", record())
    expect(r.cli("supersede", "old", "new").code).toBe(1)
  })

  it("exits 1 when either record is missing", () => {
    const r = repo().write("docs/chochin/adr/old.md", record())
    expect(r.cli("supersede", "old", "missing").code).toBe(1)
    expect(r.cli("supersede", "missing", "old").code).toBe(1)
  })
})
