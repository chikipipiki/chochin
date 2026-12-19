import { afterEach, describe, expect, it } from "vitest"
import { Vocabulary } from "../../src/vocab/vocabulary.ts"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

describe("tags", () => {
  it("lists the vocabulary with record counts", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags: ["auth"] }))
    const { code, out } = r.cli("tags")
    expect(code).toBe(0)
    expect(out.split("\n")).toEqual([
      "access-control  [0]  who may do what  (keywords: acl, jwt)",
      "api  [0]  HTTP surfaces  (keywords: endpoint, route)",
      "auth  [1]  who the caller is  (keywords: jwt, token, client-key)",
      "batching  [0]  background jobs  (keywords: batch, export)",
    ])
  })

  it("rejects an unknown subcommand with exit 2", () => {
    expect(repo().cli("tags", "frobnicate").code).toBe(2)
  })
})

describe("tags suggest", () => {
  it("ranks tags by matched words, and matches a hyphenated keyword across a space", () => {
    const r = repo().write(
      "docs/chochin/adr/a.md",
      record({ decision: "The pipeline sends the client key; a JWT token is refused at this route." }),
    )
    expect(r.cli("tags", "suggest", "a").out.split("\n")).toEqual([
      "auth  3  jwt, token, client-key",
      "    covers: who the caller is",
      "access-control  1  jwt",
      "    covers: who may do what",
      "api  1  route",
      "    covers: HTTP surfaces",
    ])
  })

  it("matches whole words with stemming while rejecting partial substrings", () => {
    const r = repo()
      .write("docs/chochin/adr/inflected.md", record({ decision: "Batched tokens. Then more." }))
      .write("docs/chochin/adr/substr.md", record({ decision: "Subtokenization and catalog. Then more." }))
    expect(r.cli("tags", "suggest", "inflected").out).toContain("auth  1  token")
    expect(r.cli("tags", "suggest", "inflected").out).toContain("batching  1  batch")
    expect(r.cli("tags", "suggest", "substr").out).toBe("No tag matches; add one with chochin tags add.")
  })

  it("exits 1 on an unknown record", () => {
    expect(repo().cli("tags", "suggest", "nope").code).toBe(1)
  })
})

describe("tags add", () => {
  it("inserts in name order, keeps comments and notes shared keywords", () => {
    const r = repo()
    const { code, out } = r.cli("tags", "add", "caching", "--covers", "what is cached: where", "--keywords", "CDN, jwt ,cdn")
    expect(code).toBe(0)
    expect(out).toContain('note: "jwt" is also on: access-control, auth')
    const text = r.read("docs/chochin/tags.yaml")
    expect(text.startsWith("# vocabulary\n")).toBe(true)
    expect(text).toContain('caching:\n  covers: "what is cached: where"\n  keywords:\n    - cdn\n    - jwt\n')
    expect(text.indexOf("batching:")).toBeLessThan(text.indexOf("caching:"))
    expect(r.cli("lint").err).not.toContain("error")
  })

  it("refuses an existing tag, a bad name and missing fields", () => {
    const r = repo()
    expect(r.cli("tags", "add", "auth", "--covers", "x", "--keywords", "y").code).toBe(1)
    expect(r.cli("tags", "add", "Bad", "--covers", "x", "--keywords", "y").code).toBe(1)
    expect(r.cli("tags", "add", "fresh", "--keywords", "y").code).toBe(2)
    expect(r.cli("tags", "add", "fresh", "--covers", "x").code).toBe(2)
  })

  it("creates the tags file when it doesn't exist; one that doesn't parse still errors", () => {
    const r = repo().write(".chochin.yaml", "records: decisions\n")
    expect(r.cli("tags").err).toContain("decisions/tags.yaml is missing")
    const { code, err } = r.cli("tags", "add", "auth", "--covers", "Sign-in", "--keywords", "login")
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(r.read("decisions/tags.yaml")).toBe("auth:\n  covers: Sign-in\n  keywords:\n    - login\n")
    expect(r.cli("tags", "edit", "auth", "--add", "session").code).toBe(0)
    r.write("decisions/tags.yaml", "auth: [\n")
    const broken = r.cli("tags", "add", "api", "--covers", "HTTP", "--keywords", "endpoint")
    expect(broken.code).toBe(1)
    expect(broken.err).toContain("decisions/tags.yaml doesn't parse; fix it first")
  })

  it("an unknown tag with no tags in the vocabulary says so and names tags add", () => {
    const r = repo().write("docs/chochin/tags.yaml", "# every tag commented out\n").write("docs/chochin/adr/a.md", record({ tags: [] }))
    const { code, err } = r.cli("set", "a", "--tags", "architecture")
    expect(code).toBe(1)
    expect(err).toContain(
      'unknown tag "architecture"; the vocabulary has no tags yet: add one with chochin tags add <name> --covers "<text>" --keywords a,b',
    )
  })

  it("refuses a generic word as a keyword", () => {
    const { code, err } = repo().cli("tags", "add", "fresh", "--covers", "x", "--keywords", "cache,the")
    expect(code).toBe(1)
    expect(err).toContain('"the" is too generic to be a keyword')
  })
})

describe("tags edit", () => {
  it("changes covers and keywords in place", () => {
    const r = repo()
    expect(r.cli("tags", "edit", "api", "--covers", "HTTP shapes", "--add", "patch", "--remove", "route").code).toBe(0)
    expect(r.read("docs/chochin/tags.yaml")).toContain("api:\n  covers: HTTP shapes\n  keywords:\n    - endpoint\n    - patch\n")
  })

  it("writes every tag's keywords one per line, sorted, so concurrent additions merge", () => {
    const r = repo()
    expect(r.cli("tags", "edit", "api", "--add", "cors,openapi").code).toBe(0)
    const text = r.read("docs/chochin/tags.yaml")
    expect(text).toContain("api:\n  covers: HTTP surfaces\n  keywords:\n    - cors\n    - endpoint\n    - openapi\n    - route\n")
    expect(text).toContain("auth:\n  covers: who the caller is\n  keywords:\n    - client-key\n    - jwt\n    - token\n")
  })

  it("skips a word that already finds the tag, plural included, and says so", () => {
    const r = repo()
    const { code, out } = r.cli("tags", "edit", "auth", "--add", "tokens,idp")
    expect(code).toBe(0)
    expect(out).toContain('note: "tokens" already finds auth; not added')
    expect(r.read("docs/chochin/tags.yaml")).toContain("keywords:\n    - client-key\n    - idp\n    - jwt\n    - token\n")
  })

  it("refuses a generic word", () => {
    const { code, err } = repo().cli("tags", "edit", "api", "--add", "using")
    expect(code).toBe(1)
    expect(err).toContain('"using" is too generic to be a keyword')
  })

  it("refuses removing a keyword the tag lacks, or the last keyword", () => {
    const r = repo()
    expect(r.cli("tags", "edit", "api", "--remove", "nope").code).toBe(1)
    expect(r.cli("tags", "edit", "api", "--remove", "endpoint,route").code).toBe(1)
    expect(r.cli("tags", "edit", "api").code).toBe(2)
  })
})

describe("tags merge", () => {
  it("retags records and folds keywords plus the old name into the target", () => {
    const r = repo()
      .write("docs/chochin/adr/one.md", record({ tags: ["batching", "api"] }))
      .write("docs/chochin/adr/both.md", record({ tags: ["api", "auth"] }))
      .write("docs/chochin/adr/other.md", record({ tags: ["access-control"] }))
    const { code, out } = r.cli("tags", "merge", "api", "auth")
    expect(code).toBe(0)
    expect(out).toBe("merged api into auth; 2 record(s) retagged")
    expect(r.read("docs/chochin/adr/one.md")).toContain("tags: [batching, auth]")
    expect(r.read("docs/chochin/adr/both.md")).toContain("tags: [auth]")
    const vocab = r.read("docs/chochin/tags.yaml")
    expect(vocab).not.toMatch(/^api:/m)
    expect(vocab).toContain(
      "auth:\n  covers: who the caller is\n  keywords:\n    - api\n    - client-key\n    - endpoint\n    - jwt\n    - route\n    - token\n",
    )
    expect(r.cli("lint").err).not.toContain("error")
  })

  it("renames when the target doesn't exist", () => {
    const r = repo().write("docs/chochin/adr/one.md", record({ tags: ["api"] }))
    expect(r.cli("tags", "merge", "api", "api-design").out).toBe("renamed api into api-design; 1 record(s) retagged")
    expect(r.read("docs/chochin/adr/one.md")).toContain("tags: [api-design]")
    expect(r.read("docs/chochin/tags.yaml")).toContain(
      "api-design:\n  covers: HTTP surfaces\n  keywords:\n    - api\n    - endpoint\n    - route\n",
    )
  })

  it("exits 1 on an unknown source", () => {
    expect(repo().cli("tags", "merge", "nope", "auth").code).toBe(1)
  })

  it("omits a generic source tag name from folded keywords so tags.yaml stays lint-clean", () => {
    const r = repo()
      .write("docs/chochin/adr/one.md", record({ tags: ["code"] }))
    expect(r.cli("tags", "add", "code", "--covers", "coding style", "--keywords", "formatting").code).toBe(0)
    expect(r.cli("tags", "merge", "code", "api").code).toBe(0)
    const vocab = r.read("docs/chochin/tags.yaml")
    expect(vocab).toContain("formatting")
    expect(vocab).not.toMatch(/^\s*- code$/m)
    expect(r.cli("lint").err).not.toContain("error")
  })

  it("refuses without modifying ADR files when folding a generic tag into its sole keyword would leave keywords empty", () => {
    const r = repo().write("docs/chochin/adr/one.md", record({ tags: ["code"] }))
    expect(r.cli("tags", "add", "code", "--covers", "coding style", "--keywords", "formatting").code).toBe(0)
    const beforeAdr = r.read("docs/chochin/adr/one.md")
    const beforeTags = r.read("docs/chochin/tags.yaml")

    const { code, err } = r.cli("tags", "merge", "code", "formatting")
    expect(code).toBe(1)
    expect(err).toContain('merging "code" into "formatting" would leave "formatting" with no keywords')
    expect(r.read("docs/chochin/adr/one.md")).toBe(beforeAdr)
    expect(r.read("docs/chochin/tags.yaml")).toBe(beforeTags)
  })

  it("deduplicates repeated source tags in a record when merging", () => {
    const r = repo().write("docs/chochin/adr/dup.md", record({ tags: ["api", "api"] }))
    const { code, out } = r.cli("tags", "merge", "api", "auth")
    expect(code).toBe(0)
    expect(out).toBe("merged api into auth; 1 record(s) retagged")
    expect(r.read("docs/chochin/adr/dup.md")).toContain("tags: [auth]")
    expect(r.cli("lint").err).not.toContain("error")
  })
})

describe("tags remove", () => {
  it("removes an unused tag and refuses a used one", () => {
    const r = repo().write("docs/chochin/adr/one.md", record({ tags: ["api"] }))
    expect(r.cli("tags", "remove", "api").code).toBe(1)
    expect(r.cli("tags", "remove", "batching").code).toBe(0)
    expect(r.read("docs/chochin/tags.yaml")).not.toContain("batching:")
  })
})

describe("search through tags", () => {
  it("scores a keyword like a Decision hit, below a title hit, and says which tag", () => {
    const r = repo()
      .write("docs/chochin/adr/in-title.md", record({ tags: ["batching"], date: "2026-01-01", title: "JWT rules" }))
      .write(
        "docs/chochin/adr/in-decision.md",
        record({ tags: ["batching"], date: "2026-08-15", decision: "Validate the JWT here. More." }),
      )
      .write("docs/chochin/adr/via-auth.md", record({ tags: ["auth"], date: "2026-09-01" }))
      .write("docs/chochin/adr/via-acl.md", record({ tags: ["access-control"], date: "2026-08-01" }))
      .write("docs/chochin/adr/unrelated.md", record({ tags: ["api"] }))
    expect(r.cli("search", "jwt").out.split("\n")).toEqual([
      "in-title  [accepted]  JWT rules — Do the thing.",
      "via-auth  [accepted]  A title — Do the thing.  (via tag auth)",
      "in-decision  [accepted]  A title — Validate the JWT here.",
      "via-acl  [accepted]  A title — Do the thing.  (via tag access-control)",
    ])
  })

  it("matches a plural against a singular keyword", () => {
    const r = repo().write("docs/chochin/adr/via-auth.md", record({ tags: ["auth"] }))
    expect(r.cli("search", "tokens").out.split("\n")[0]).toBe("via-auth  [accepted]  A title — Do the thing.  (via tag auth)")
  })

  it("matches -ed and -ing forms against the base keyword", () => {
    const r = repo()
      .write("docs/chochin/adr/via-api.md", record({ tags: ["api"] }))
      .write("docs/chochin/adr/via-batching.md", record({ tags: ["batching"] }))
    expect(r.cli("search", "routed").out.split("\n")[0]).toBe("via-api  [accepted]  A title — Do the thing.  (via tag api)")
    expect(r.cli("search", "exporting").out.split("\n")[0]).toBe(
      "via-batching  [accepted]  A title — Do the thing.  (via tag batching)",
    )
    expect(r.cli("search", "batched").out.split("\n")[0]).toBe(
      "via-batching  [accepted]  A title — Do the thing.  (via tag batching)",
    )
    expect(r.cli("tags", "edit", "api", "--add", "routing").out).toContain('note: "routing" already finds api; not added')
  })

  it("names the words that aren't keywords, skipping generic ones, with how to add one", () => {
    const r = repo().write("docs/chochin/adr/via-auth.md", record({ tags: ["auth"] }))
    const lines = r.cli("search", "the", "jwt", "idp", "session").out.split("\n")
    expect(lines[0]).toBe("via-auth  [accepted]  A title — Do the thing.  (via tag auth)")
    expect(lines.at(-1)).toBe(
      "Not keywords: idp, session. If you then find the record one of them meant (a hook briefing, a marker, another search), add it to that record's tag: chochin tags edit <tag> --add <word>",
    )
  })

  it("says when nothing matches", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ tags: ["auth"] }))
    expect(r.cli("search", "jwt").out).not.toContain("Not keywords")
    expect(r.cli("search", "zustand").out.split("\n")[0]).toBe("No records match.")
  })

  it("rejects an unknown --tag with the tags it is a keyword of", () => {
    const { code, err } = repo().cli("list", "--tag", "jwt")
    expect(code).toBe(1)
    expect(err).toBe('unknown tag "jwt"; it is a keyword of: access-control, auth')
  })

  it("Vocabulary.tagsForWord stems tag names (e.g. 'hook' matches tag 'hooks')", () => {
    const r = repo().write(
      "docs/chochin/tags.yaml",
      "hooks:\n  covers: lifecycle callbacks\n  keywords:\n    - pre-edit\n",
    )
    const vocab = Vocabulary.load(r.root)
    expect(vocab.tagsForWord("hook")).toEqual(["hooks"])
    expect(vocab.tagsForWord("hooks")).toEqual(["hooks"])
  })
})
