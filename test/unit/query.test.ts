import { basename } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { applicableTo } from "../../src/records/match.ts"
import { RecordRepository } from "../../src/records/repository.ts"
import { search } from "../../src/records/search.ts"
import { Vocabulary } from "../../src/vocab/vocabulary.ts"
import { makeRepo, record, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

describe("list", () => {
  it("defaults to accepted and undecided, newest first", () => {
    const r = repo()
      .write("docs/chochin/adr/older.md", record({ date: "2026-01-01", title: "Older" }))
      .write("docs/chochin/adr/newer.md", record({ date: "2026-05-01", title: "Newer" }))
      .write("docs/chochin/adr/open.md", record({ status: "undecided", date: "2026-03-01", title: "Open" }))
      .write("docs/chochin/adr/gone.md", record({ status: "deprecated", date: "2026-06-01", title: "Gone" }))
    expect(r.cli("list").out.split("\n")).toEqual([
      "newer  [accepted]  Newer — Do the thing.",
      "open  [undecided]  Open — An open question.",
      "older  [accepted]  Older — Do the thing.",
    ])
    expect(r.cli("list", "--status", "all").out).toContain("gone  [deprecated]")
  })

  it("filters by tag", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ tags: ["api"] }))
      .write("docs/chochin/adr/b.md", record({ tags: ["batching"] }))
    expect(r.cli("list", "--tag", "batching").out).toMatch(/^b {2}/)
  })

  it("rejects an unknown status with exit 2", () => {
    expect(repo().cli("list", "--status", "proposed").code).toBe(2)
  })
})

describe("search", () => {
  it("ranks a title hit above a body hit", () => {
    const r = repo()
      .write(
        "docs/chochin/adr/body-hit.md",
        record({
          date: "2026-09-01",
          body: record().split("# A title\n\n")[1].replace("Because.", "Because of caching."),
        }),
      )
      .write("docs/chochin/adr/title-hit.md", record({ date: "2026-01-01", title: "Caching API responses" }))
      .write("docs/chochin/adr/no-hit.md", record())
    const lines = r.cli("search", "caching").out.split("\n").filter((l) => !l.startsWith("Not keywords"))
    expect(lines.map((l) => l.split(" ")[0])).toEqual(["title-hit", "body-hit"])
  })

  it("strips punctuation/stopwords, avoids substring false positives, stems words, and boosts Reuse", () => {
    const reuseBody = record().split("# A title\n\n")[1].replace("The thing.", "Use retryBackoff() from src/retry.ts.")
    const whyBody = record().split("# A title\n\n")[1].replace("Because.", "Because retries happen.")
    const falseSubstr = record().split("# A title\n\n")[1].replace("Because.", "Dialog box.")
    const r = repo()
      .write("docs/chochin/adr/reuse-hit.md", record({ date: "2026-01-01", body: reuseBody }))
      .write("docs/chochin/adr/why-hit.md", record({ date: "2026-09-01", body: whyBody }))
      .write("docs/chochin/adr/dialog.md", record({ date: "2026-09-02", body: falseSubstr }))
    const retryLines = r.cli("search", "how do we retry, backoff?").out.split("\n").filter((l) => !l.startsWith("Not keywords"))
    expect(retryLines.map((l) => l.split(" ")[0])).toEqual(["reuse-hit", "why-hit"])
    expect(r.cli("search", "log").out.split("\n")[0]).toBe("No records match.")
  })

  /** Eight records whose title, Decision and Why say "open" (6 points each), and one naming all three words only in Why (3). */
  function panels(): RepoFixture {
    const r = repo().write(
      "docs/chochin/adr/panel-groups.md",
      record({ date: "2026-01-01", title: "Layout", body: record().split("# A title\n\n")[1].replace("Because.", "A panel group stays open.") }),
    )
    for (let i = 0; i < 8; i++) {
      const body = record({ decision: "Keep it open." }).split("# A title\n\n")[1].replace("Because.", "Open.")
      r.write(`docs/chochin/adr/open-${i}.md`, record({ date: `2026-0${i + 1}-02`, title: `Open thing ${i}`, body }))
    }
    return r
  }
  const slugs = (out: string): string[] =>
    out.split("\n").filter((l) => !l.startsWith("Not keywords") && !l.startsWith("…")).map((l) => l.split(" ")[0])

  it("ranks the record matching every word above records piling points on a word every record has", () => {
    const out = panels().cli("search", "panel group open").out
    expect(slugs(out)).toEqual(["panel-groups", ...[7, 6, 5, 4, 3, 2, 1, 0].map((i) => `open-${i}`)])
    expect(out).not.toContain("…")
  })

  it("weighs a word in every record least, not 0: its matches rank by their points", () => {
    const r = repo()
      .write("docs/chochin/adr/loud.md", record({ date: "2026-01-01", title: "Open menus", decision: "Keep it open." }))
      .write(
        "docs/chochin/adr/quiet.md",
        record({ date: "2026-05-01", body: record().split("# A title\n\n")[1].replace("Because.", "Menus open.") }),
      )
    expect(slugs(r.cli("search", "open").out)).toEqual(["loud", "quiet"])
    const found = search(new RecordRepository(r.root).loadAll(), "open", {}, Vocabulary.load(r.root))
    expect(found.map((m) => [m.record.slug, m.score])).toEqual([
      ["loud", Math.round(5 * Math.log(2) * 1e9) / 1e9],
      ["quiet", Math.round(Math.log(2) * 1e9) / 1e9],
    ])
  })

  it("includes unmatched query words in the share ceiling without changing score or ranking", () => {
    const r = repo().write(
      "docs/chochin/adr/auth.md",
      record({ date: "2026-01-01", title: "Auth", decision: "Use auth.", body: "## Context\n\nC.\n\n## Decision\n\nUse auth.\n\n## Why\n\nAuth.\n\n## Consequences\n\nX.\n\n## Reuse\n\nR.\n" }),
    )
    const found = search(
      new RecordRepository(r.root).loadAll(),
      "auth oauth2 pkce refresh",
      {},
      Vocabulary.load(r.root),
    )
    expect(found).toHaveLength(1)
    expect(found[0].record.slug).toBe("auth")
    // All four words weigh ln(1 + 1 / 1) = ln 2; "auth" earns all 6 points, the other three earn 0.
    expect(found[0].score).toBe(Math.round(6 * Math.log(2) * 1e9) / 1e9)
    expect(found[0].share).toBeCloseTo(1 / 4, 9)
  })

  it("ranks a record matching two rare words above one matching three common ones", () => {
    // "colour pair open close menu": open and close are in every filler, pair in three of them, colour and menu in one record.
    const r = repo()
      .write("docs/chochin/adr/colour-menu.md", record({ date: "2026-01-01", title: "Colour menu entries" }))
      .write("docs/chochin/adr/pair-open-close.md", record({ date: "2026-09-01", title: "Pair open close handling" }))
    for (let i = 0; i < 8; i++) {
      const decision = i < 3 ? "Open and close each pair." : "Open and close it."
      r.write(`docs/chochin/adr/filler-${i}.md`, record({ date: `2026-0${i + 1}-03`, title: `Filler ${i}`, decision }))
    }
    const order = slugs(r.cli("search", "colour pair open close menu").out)
    expect(order[0]).toBe("colour-menu")
    expect(order[1]).toBe("pair-open-close")
  })

  it("prints the 10 best, then how to list the rest; --all prints every match", () => {
    const r = repo()
    for (let i = 1; i <= 12; i++) {
      r.write(`docs/chochin/adr/cache-${i}.md`, record({ date: `2026-01-${String(i).padStart(2, "0")}`, title: `Cache ${i}` }))
    }
    r.write("docs/chochin/adr/other.md", record())
    const capped = r.cli("search", "cache", "--status", "accepted").out.split("\n")
    expect(slugs(capped.join("\n"))).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((i) => `cache-${i}`))
    expect(capped).toContain("… and 2 more: chochin search cache --status accepted --all")
    const all = r.cli("search", "cache", "--status", "accepted", "--all").out
    expect(slugs(all)).toHaveLength(12)
    expect(all).not.toContain("…")
  })

  it("repeats -C in the line that lists the rest, so it runs from where the search ran", () => {
    const r = repo()
    for (let i = 1; i <= 12; i++) {
      r.write(`docs/chochin/adr/cache-${i}.md`, record({ date: `2026-01-${String(i).padStart(2, "0")}`, title: `Cache ${i}` }))
    }
    const dir = `../${basename(r.root)}`
    const tail = r.cli("-C", dir, "search", "cache").out.split("\n").find((l) => l.startsWith("…"))
    expect(tail).toBe(`… and 2 more: chochin -C ${dir} search cache --all`)
    const again = r.cli(...(tail ?? "").split(": chochin ")[1].split(" "))
    expect(again.code).toBe(0)
    expect(slugs(again.out)).toHaveLength(12)
  })
})

describe("for", () => {
  it("reports scope and marker matches with the reason", () => {
    const r = repo()
      .write("docs/chochin/adr/by-scope.md", record({ scope: ["src/**/*.cs"] }))
      .write("docs/chochin/adr/by-marker.md", record({ scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/service.cs", "// ADR by-marker: why\nclass Service {}\n")
    const { code, out } = r.cli("for", "src/service.cs")
    expect(code).toBe(0)
    expect(out).toContain("by-scope  [accepted]")
    expect(out).toContain("    scope src/**/*.cs")
    expect(out).toContain("by-marker  [accepted]")
    expect(out).toContain("    marker src/service.cs:1")
  })

  it("matches a path that doesn't exist yet against scopes", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
    expect(r.cli("for", "src/planned/new.cs").out).toContain("a  [accepted]")
  })

  it("expands a directory to the files under it", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/*.cs"] }))
    expect(r.cli("for", "src").out).toContain("a  [accepted]")
  })

  it("lists stale markers separately", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"], scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/a.ts", "// ADR old: why\n")
    const out = r.cli("for", "src/a.ts").out
    expect(out).toContain("Stale markers")
    expect(out).toContain("src/a.ts:1  old (superseded by new)")
    expect(out).not.toContain("old  [superseded]")
  })

  it("--diff includes uncommitted and untracked changes since the merge base", () => {
    const r = repo()
      .write("docs/chochin/adr/cs.md", record({ scope: ["src/*.cs"] }))
      .write("docs/chochin/adr/ts.md", record({ scope: ["web/*.ts"] }))
      .write("docs/chochin/adr/md.md", record({ scope: ["notes/*.md"] }))
      .write("web/a.ts", "")
      .write("notes/a.md", "")
      .commit()
    r.git("checkout", "-q", "-b", "feature")
    r.write("src/service.cs", "class Service {}\n")
    r.write("web/new.ts", "")
    const out = r.cli("for", "--diff", "main").out
    expect(out).toContain("cs  [accepted]")
    expect(out).toContain("ts  [accepted]")
    expect(out).not.toContain("md  [accepted]")
  })

  it("says so when nothing applies", () => {
    expect(repo().cli("for", "src/service.cs").out).toBe("No ADRs apply.")
  })

  it("names the first two markers of a record and counts the rest, like scope files (review 7)", () => {
    const r = repo().write("docs/chochin/adr/api-errors.md", record({ scope: ["web/**"] }))
    const paths: string[] = []
    for (let i = 0; i < 300; i++) {
      const rel = `src/routes/r${String(i).padStart(3, "0")}.ts`
      r.write(rel, "// ADR api-errors: one error shape\nexport {}\n")
      paths.push(rel)
    }
    const records = new RecordRepository(r.root).loadAll()
    const [hit] = applicableTo(r.root, records, paths).applicable
    expect(hit.reasons).toEqual(["marker src/routes/r000.ts:1", "marker src/routes/r001.ts:1", "and 298 more markers"])
    const three = applicableTo(r.root, records, paths.slice(0, 3)).applicable[0].reasons
    expect(three).toEqual(["marker src/routes/r000.ts:1", "marker src/routes/r001.ts:1", "and 1 more marker"])
    expect(applicableTo(r.root, records, paths.slice(0, 2)).applicable[0].reasons).toHaveLength(2)
  })

  it("applicableTo skips unknown-status records referenced by an in-code marker", () => {
    const r = repo()
      .write("docs/chochin/adr/draft.md", record({ status: "proposed", scope: ["web/**"] }))
      .write("src/a.ts", "// ADR draft: why\n")
    const records = new RecordRepository(r.root).loadAll()
    expect(records[0].status).toBe("unknown")
    expect(applicableTo(r.root, records, ["src/a.ts"])).toEqual({ applicable: [], stale: [] })
  })
})

describe("for --markdown", () => {
  function prRepo(): RepoFixture {
    const r = repo()
      .write("docs/chochin/adr/open.md", record({ status: "undecided", title: "Which one?", scope: ["src/**"] }))
      .write("docs/chochin/adr/old.md", record({ title: "Old rule", decision: "Do the old thing." }))
      .write("docs/chochin/adr/kept.md", record({ title: "Kept rule", scope: ["web/**"], decision: "Keep it." }))
      .write("docs/chochin/adr/scoped.md", record({ title: "Scoped rule", scope: ["src/*.cs"], decision: "Scoped." }))
      .write("web/a.ts", "")
      .commit()
    r.git("checkout", "-q", "-b", "feature")
    return r
  }

  it("names what happened to each record the diff adds or changes", () => {
    const r = prRepo()
      .write("docs/chochin/adr/open.md", record({ title: "Pick A", decision: "Use A." }))
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new", title: "Old rule" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"], title: "New rule", decision: "Do the new thing." }))
      .write("docs/chochin/adr/kept.md", record({ title: "Kept rule, reworded", scope: ["web/**"], decision: "Keep it." }))
      .commit()
    const out = r.cli("for", "--diff", "main", "--markdown").out
    expect(out).toContain("**Records this PR adds or changes** — merging accepts them.")
    expect(out).toContain("- **added** · `new` New rule `accepted` — Do the new thing.")
    expect(out).toContain("- **resolved** · `open` Pick A `accepted` — Use A.")
    expect(out).toContain("- **superseded** by `new` · `old` Old rule `superseded`")
    expect(out).toContain("- **edited** · `kept` Kept rule, reworded `accepted` — Keep it.")
  })

  it("lists the records that apply, with what matched, flagging open questions", () => {
    const r = prRepo().write("src/service.cs", "// ADR kept: why\nclass Service {}\n")
    const out = r.cli("for", "--diff", "main", "--markdown").out
    expect(out).not.toContain("Records this PR adds or changes")
    expect(out).toContain("**Records that apply to the changed files**")
    expect(out).toContain("- `scoped` Scoped rule `accepted` — Scoped.\n  <sub>matched by scope `src/*.cs`</sub>")
    expect(out).toContain(
      "- `open` Which one? `undecided` **Open question — don't settle it in this PR.** — An open question.",
    )
    expect(out).toContain("<sub>matched by marker `src/service.cs:1`</sub>")
  })

  it("leaves a record the diff changes out of the records that apply", () => {
    const r = prRepo()
      .write("docs/chochin/adr/kept.md", record({ title: "Kept rule", scope: ["web/**"], decision: "Keep it now." }))
      .write("web/a.ts", "// ADR kept: why\n")
    const out = r.cli("for", "--diff", "main", "--markdown").out
    expect(out).toContain("- **edited** · `kept`")
    expect(out).not.toContain("Records that apply")
  })

  it("lists stale markers", () => {
    const r = prRepo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "kept", title: "Old rule" }))
      .write("web/b.ts", "// ADR old: why\n")
    const out = r.cli("for", "--diff", "main", "--markdown").out
    expect(out).toContain("**Stale markers** — their record is superseded or deprecated.")
    expect(out).toContain("- `web/b.ts:1` → `old` (superseded by `kept`)")
  })

  it("links titles under --link-base", () => {
    const r = prRepo().write("src/service.cs", "class Service {}\n")
    const out = r.cli("for", "--diff", "main", "--markdown", "--link-base", "https://x/blob/abc/").out
    expect(out).toContain("- [Scoped rule](https://x/blob/abc/docs/chochin/adr/scoped.md) `accepted`")
  })

  it("prints nothing when there is nothing to list", () => {
    const { code, out } = prRepo().write("notes.txt", "").cli("for", "--diff", "main", "--markdown")
    expect(code).toBe(0)
    expect(out).toBe("")
  })

  it("needs --diff, and --link-base needs --markdown", () => {
    const r = repo()
    expect(r.cli("for", "src", "--markdown").code).toBe(2)
    expect(r.cli("for", "--diff", "main", "--link-base", "https://x/").code).toBe(2)
  })
})

describe("refs", () => {
  it("lists every marker for a record", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record())
      .write("src/x.ts", "// ADR a: one\n")
      .write("src/y.conf", "x\n# ADR a: two\n")
    expect(r.cli("refs", "a").out.split("\n")).toEqual(["src/x.ts:1  ADR a: one", "src/y.conf:2  ADR a: two"])
  })

  it("exits 1 on an unknown slug", () => {
    expect(repo().cli("refs", "nope").code).toBe(1)
  })
})
