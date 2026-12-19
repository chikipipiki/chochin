import { afterEach, describe, expect, it } from "vitest"
import { lint, type LintOptions } from "../../src/records/lint.ts"
import { applicableTo } from "../../src/records/match.ts"
import { AdrRecord } from "../../src/records/record.ts"
import { RecordRepository } from "../../src/records/repository.ts"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

const messages = (r: RepoFixture, opts?: LintOptions): { errors: string[]; warnings: string[] } => {
  const { errors, warnings } = lint(r.root, opts)
  return {
    errors: errors.map((e) => e.message),
    warnings: warnings.map((w) => w.message).filter((m) => !m.endsWith("is used by no record")),
  }
}

describe("records", () => {
  it("loads a valid record of each status", () => {
    const r = repo()
      .write("docs/chochin/adr/one.md", record())
      .write("docs/chochin/adr/two.md", record({ status: "undecided" }))
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
      .write("docs/chochin/adr/gone.md", record({ status: "deprecated" }))
      .write(
        "docs/chochin/adr/dropped.md",
        record({ status: "deprecated", body: record({ status: "undecided" }).split("# A title\n\n")[1] }),
      )
    expect(messages(r)).toEqual({ errors: [], warnings: [] })
  })

  it("passes with no records and an empty vocabulary", () => {
    const r = repo().write("docs/chochin/tags.yaml", "# none yet\n")
    expect(lint(r.root)).toMatchObject({ errors: [], warnings: [] })
  })

  it.each<[string, string, RegExp]>([
    ["a missing title", record().replace("# A title\n", ""), /exactly one "# Title"/],
    ["a missing required section", record().replace("## Reuse\n\nThe thing.\n", ""), /missing section\(s\): ## Reuse/],
    [
      "sections out of order",
      record({ body: "## Decision\n\nX.\n\n## Context\n\nY.\n\n## Why\n\nZ.\n\n## Consequences\n\nC.\n\n## Reuse\n\nR.\n" }),
      /out of order/,
    ],
    ["an empty required section", record({ decision: "<!-- todo -->" }), /## Decision is empty/],
    ["an unknown frontmatter key", record({ extraFm: "owner: me" }), /unknown frontmatter key "owner"/],
    ["a bad status", record({ status: "proposed" }), /status must be one of/],
    ["a bad date", record({ date: "2026-13-01" }), /ISO date/],
    ["missing frontmatter", "# A title\n", /missing frontmatter/],
  ])("reports %s", (_, text, pattern) => {
    const r = repo().write("docs/chochin/adr/bad.md", text)
    expect(messages(r).errors).toContainEqual(expect.stringMatching(pattern))
  })

  it("reports an unquoted frontmatter value that starts with * (a YAML alias) instead of crashing, and set refuses it", () => {
    const r = repo().write("docs/chochin/adr/bad.md", record().replace('scope: ["src/**"]', "scope: [**/a.ts]"))
    expect(messages(r).errors).toEqual([
      'frontmatter: Unresolved alias (the anchor must be set before the alias): */a.ts; a value that starts with * must be quoted, as in "**/a.ts"',
    ])
    expect(r.cli("set", "bad", "--scope", "**/a.ts")).toMatchObject({
      code: 1,
      err: "fix the frontmatter of docs/chochin/adr/bad.md first",
    })
  })

  it("reports a malformed slug", () => {
    const r = repo().write("docs/chochin/adr/Bad_Slug.md", record())
    expect(messages(r).errors).toContainEqual(expect.stringMatching(/not a valid slug/))
  })

  it("ignores headings inside code fences", () => {
    const body = record({ decision: "Do it.\n\n```sh\n# not a title\n## Not a section\n```" })
    const r = repo().write("docs/chochin/adr/fenced.md", body)
    expect(messages(r).errors).toEqual([])
  })

  it("does not let inline ```foo``` at line start swallow subsequent ## sections", () => {
    const text = record({ decision: "```foo``` is an inline code span at line start." })
    const parsed = AdrRecord.parse("inline-code", "docs/chochin/adr/inline-code.md", text)
    expect(parsed.sections.map((s) => s.name)).toEqual(["Context", "Decision", "Why", "Consequences", "Reuse"])
    const r = repo().write("docs/chochin/adr/inline-code.md", text)
    expect(messages(r).errors).toEqual([])
  })
})

describe("tags", () => {
  it("errors on an unknown tag and passes a listed one", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags: ["api", "nope"] }))
    expect(messages(r).errors).toEqual(['unknown tag "nope"; run chochin tags'])
  })

  it("names the tags an unknown tag is a keyword of", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags: ["jwt"] }))
    expect(messages(r).errors).toEqual(['unknown tag "jwt"; it is a keyword of: access-control, auth'])
  })

  it.each<[string[]]>([[[]], [["api", "auth", "batching", "access-control"]]])("errors on %j tags", (tags) => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags }))
    expect(messages(r).errors).toEqual([`needs 1–3 tags, has ${tags.length}`])
  })

  it("warns on a tag no record uses", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags: ["api", "auth", "batching"] }))
    expect(lint(r.root).warnings.map((w) => w.message)).toEqual(["tag access-control is used by no record"])
  })

  it.each<[string, string, RegExp]>([
    ["a bad name", "Bad_Name:\n  covers: x\n  keywords: [y]\n", /name must be lowercase/],
    ["missing covers", "a:\n  keywords: [y]\n", /covers must say/],
    ["no keywords", "a:\n  covers: x\n  keywords: []\n", /keywords must be a non-empty list/],
    ["an uppercase keyword", "a:\n  covers: x\n  keywords: [Jwt]\n", /must be lowercase: Jwt/],
    ["a duplicate keyword", "a:\n  covers: x\n  keywords: [y, y]\n", /duplicate keywords: y/],
    ["a generic keyword", "a:\n  covers: x\n  keywords: [y, the]\n", /too generic to be keywords: the/],
    ["an unknown key", "a:\n  covers: x\n  keywords: [y]\n  owner: me\n", /unknown key "owner"/],
    ["a flat list", "- a\n- b\n", /must map each tag/],
  ])("reports a vocabulary with %s", (_, text, pattern) => {
    const r = repo().write("docs/chochin/tags.yaml", text)
    expect(messages(r).errors).toContainEqual(expect.stringMatching(pattern))
  })

  it("allows a keyword on several tags", () => {
    expect(messages(repo()).errors).toEqual([])
  })
})

describe("links", () => {
  it("errors on a one-way supersedes", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record())
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
    expect(messages(r).errors).toEqual(["supersedes old, but old isn't superseded-by new"])
  })

  it("errors on a one-way superseded-by", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record())
    expect(messages(r).errors).toEqual(["superseded-by new, but new doesn't list old in supersedes"])
  })

  it("errors on superseded-by without status superseded", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
    expect(messages(r).errors).toContain("superseded-by is set but status is accepted")
  })

  it("errors on links from an undecided record", () => {
    const r = repo().write("docs/chochin/adr/q.md", record({ status: "undecided", supersedes: ["x"] }))
    expect(messages(r).errors).toContain("an undecided record neither supersedes nor is superseded")
  })
})

describe("code pointers", () => {
  it("errors on a scope glob that matches nothing", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    expect(messages(r).errors).toEqual(["scope glob matches no file: nowhere/**"])
  })

  it("errors on an empty scope unless undecided", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: [] }))
    expect(messages(r).errors).toEqual(["scope must list at least one glob"])
  })

  it("reports an empty scope glob cleanly without throwing, and applicableTo skips it while briefing healthy records", () => {
    const r = repo()
      .write("docs/chochin/adr/empty-glob.md", record({ scope: [""] }))
      .write("docs/chochin/adr/healthy.md", record({ scope: ["src/**"] }))
    expect(messages(r).errors).toEqual(["scope glob cannot be empty"])
    const records = new RecordRepository(r.root).loadAll()
    const matched = applicableTo(r.root, records, ["src/service.cs"])
    expect(matched.applicable.map((a) => a.record.slug)).toEqual(["healthy"])
  })

  it("matches a scope against an untracked file", () => {
    const r = repo().write("new/thing.ts", "x").write("docs/chochin/adr/a.md", record({ scope: ["new/*.ts"] }))
    expect(messages(r).errors).toEqual([])
  })

  it.each(["superseded", "deprecated"])("skips pointer checks on a %s record", (status) => {
    const r = repo()
      .write(
        "docs/chochin/adr/a.md",
        record({ status, scope: ["gone/**"], supersededBy: status === "superseded" ? "b" : undefined }),
      )
      .write("docs/chochin/adr/b.md", record({ supersedes: status === "superseded" ? ["a"] : undefined }))
    expect(messages(r).errors).toEqual([])
  })

  it("errors on a missing exemplar path", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ exemplars: "exemplars:\n  - { path: src/missing.cs }" }))
    expect(messages(r).errors).toEqual(["exemplar path doesn't exist: src/missing.cs"])
  })

  it.each(["Missing", "Delete"])("errors on a symbol that is absent or only a substring (%s)", (symbol) => {
    const r = repo().write(
      "docs/chochin/adr/a.md",
      record({ exemplars: `exemplars:\n  - { path: src/service.cs, symbol: ${symbol} }` }),
    )
    expect(messages(r).errors).toEqual([`exemplar symbol ${symbol} not found in src/service.cs`])
  })

  it("passes a whole-word symbol and a path-only exemplar", () => {
    const ex = "exemplars:\n  - { path: src/service.cs, symbol: DeleteAsync }\n  - { path: src/service.cs }"
    const r = repo().write("docs/chochin/adr/a.md", record({ exemplars: ex }))
    expect(messages(r).errors).toEqual([])
  })

  it("errors on more than 3 exemplars", () => {
    const ex = "exemplars:\n" + "  - { path: src/service.cs }\n".repeat(4).trimEnd()
    const r = repo().write("docs/chochin/adr/a.md", record({ exemplars: ex }))
    expect(messages(r).errors).toEqual(["at most 3 exemplars, found 4"])
  })
})

describe("markers", () => {
  it.each<[string, string]>([
    ["src/a.ts", "// ADR known: why\n"],
    ["src/a.sh", "# ADR known: why\n"],
    ["src/a.html", "<!-- ADR known: why -->\n"],
  ])("finds a marker in %s", (path, text) => {
    const r = repo().write("docs/chochin/adr/known.md", record()).write(path, text).commit()
    expect(messages(r).errors).toEqual([])
    r.write(path, text.replace("known", "unknown"))
    expect(messages(r).errors).toEqual(["marker names no record: unknown"])
  })

  it("scans untracked files", () => {
    const r = repo().write("src/new.ts", "// ADR ghost: why\n")
    expect(messages(r).errors).toEqual(["marker names no record: ghost"])
  })

  it("warns on a marker naming a superseded record", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
      .write("src/a.ts", "// ADR old: why\n")
    expect(messages(r)).toEqual({ errors: [], warnings: ["marker names superseded record old; migrate to new"] })
  })

  it("skips the records folder, the configured skips, ignored and binary files", () => {
    const r = repo()
      .write(".chochin.yaml", "skip: [tools/adr/]\n")
      .write("docs/chochin/adr/README.md", "Grammar: ADR example-slug: why\n")
      .write("tools/adr/test/x.test.mjs", "// ADR fixture-slug: why\n")
      .write("ignored/a.ts", "// ADR ghost: why\n")
      .write("src/blob.bin", Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from("ADR ghost: why")]))
    expect(messages(r).errors).toEqual([])
  })

  it("finds markers accurately even when git config enables color.grep=always and grep.column=true", () => {
    const r = repo()
      .write("docs/chochin/adr/known.md", record())
      .write("src/a.ts", "const x = 1\n// ADR ghost: why\n")
      .commit()
    r.git("config", "color.grep", "always")
    r.git("config", "grep.column", "true")
    const result = lint(r.root)
    expect(result.errors).toEqual([{ where: "src/a.ts:2", message: "marker names no record: ghost" }])
  })
})

describe("--base", () => {
  it("errors on a record deleted or renamed since the base", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    r.git("checkout", "-q", "-b", "feature")
    r.remove("docs/chochin/adr/a.md")
    r.write("docs/chochin/adr/b.md", record())
    expect(messages(r, { base: "main" }).errors).toEqual([
      "record was deleted or renamed since main; slugs are permanent, supersede or deprecate instead",
    ])
  })

  it("warns when an accepted record's Decision changes", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    r.git("checkout", "-q", "-b", "feature")
    r.write("docs/chochin/adr/a.md", record({ decision: "Do another thing." }))
    expect(messages(r, { base: "main" }).warnings).toEqual([
      "## Decision changed on a record accepted at main; supersede it unless this is a wording fix",
    ])
  })

  it("passes an added record", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).commit()
    r.git("checkout", "-q", "-b", "feature")
    r.write("docs/chochin/adr/b.md", record())
    expect(messages(r, { base: "main" })).toEqual({ errors: [], warnings: [] })
  })

  it("compares against the merge base, so records added to the base later aren't missing", () => {
    const r = repo()
    r.git("checkout", "-q", "-b", "feature")
    r.git("checkout", "-q", "main")
    r.write("docs/chochin/adr/later.md", record()).commit("later on main")
    r.git("checkout", "-q", "feature")
    expect(messages(r, { base: "main" }).errors).toEqual([])
  })
})
