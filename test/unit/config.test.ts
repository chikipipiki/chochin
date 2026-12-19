import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { run } from "../../src/cli/index.ts"
import { locate, readConfig } from "../../src/core/config.ts"
import { readTextFile } from "../../src/core/fs.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import type { StopDecision } from "../../src/hooks/engine.ts"
import { lint } from "../../src/records/lint.ts"
import { TAGS, makeRepo, record, type RepoFixture } from "../fixture.ts"

const preEdit = (input: ClaudeHookInput, opts?: { stateDir?: string }): string =>
  new ClaudeAdapter(opts).handle("pre-edit", input)

const postRead = (input: ClaudeHookInput, opts?: { stateDir?: string }): string =>
  new ClaudeAdapter(opts).handle("post-read", input)

const stop = (input: ClaudeHookInput, opts?: { stateDir?: string }): StopDecision => {
  const raw = new ClaudeAdapter(opts).handle("stop", input)
  if (!raw) return { block: false, reason: "" }
  const parsed = JSON.parse(raw) as { decision?: string; reason?: string }
  return { block: parsed.decision === "block", reason: parsed.reason ?? "" }
}

/** Stop after the session wrote src/a.ts (H2: the comment check looks only at the session's own files). */
const stopAfterWriting = (r: RepoFixture, stateDir: string): StopDecision => {
  preEdit({ session_id: "s", cwd: r.root, tool_input: { file_path: join(r.root, "src/a.ts") } }, { stateDir })
  return stop({ session_id: "s", cwd: r.root }, { stateDir })
}

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const LONG = "// one\n// two\n// three\nx()\n"

const lintErrors = (r: RepoFixture): string[] => lint(r.root).errors.map((e) => `${e.where}: ${e.message}`)

describe(".chochin.yaml", () => {
  it("is the opt-in: without one the hooks stay silent", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
    r.remove(".chochin.yaml")
    r.write("src/a.ts", LONG)
    const stateDir = tempDir()
    const file = join(r.root, "src/a.ts")
    expect(preEdit({ session_id: "s", cwd: r.root, tool_input: { file_path: file } }, { stateDir })).toBe("")
    expect(postRead({ session_id: "s", cwd: r.root, tool_name: "Read", tool_input: { file_path: file } }, { stateDir })).toBe("")
    expect(stop({ session_id: "s", cwd: r.root }, { stateDir }).block).toBe(false)
  })

  it("is the opt-in: without one the CLI says so", () => {
    const r = repo()
    r.remove(".chochin.yaml")
    const { code, err } = r.cli("list")
    expect(code).toBe(1)
    expect(err).toContain("not inside an ADR repo (no .chochin.yaml at the git root); cd into one or pass -C <dir>")
  })

  it("-C runs a command against another repo", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Over there" }))
    const out: string[] = []
    const code = run(["-C", r.root, "list"], { cwd: tempDir(), out: (l) => out.push(l), err: () => {} })
    expect(code).toBe(0)
    expect(out.join("\n")).toContain("Over there")
  })

  it("-C needs an existing directory (rejects missing path, file, and empty string)", () => {
    const r = repo()
    for (const arg of ["nope", "src/service.cs", ""]) {
      const { code, err } = r.cli("-C", arg, "list")
      expect(code).toBe(2)
      expect(err).toContain("-C needs an existing directory")
    }
  })

  it("puts the records where `records` says", () => {
    const r = repo()
      .write(".chochin.yaml", "records: decisions/\n")
      .write("decisions/tags.yaml", TAGS)
      .write("decisions/a.md", record({ title: "Kept elsewhere" }))
    expect(r.cli("list").out).toContain("Kept elsewhere")
    expect(lintErrors(r)).toEqual([])
  })

  it("supports separate `records` and `tags` paths (including .yml)", () => {
    const r = repo()
      .write(".chochin.yaml", "records: decisions/adrs\ntags: decisions/vocab.yml\n")
      .write("decisions/vocab.yml", TAGS)
      .write("decisions/adrs/a.md", record({ title: "Separate tags" }))
    expect(r.cli("list").out).toContain("Separate tags")
    expect(lintErrors(r)).toEqual([])
  })

  it("invalidates cached config automatically when .chochin.yaml changes", () => {
    const r = repo().write("src/a.ts", "// CUSTOM ghost: why\n")
    expect(lintErrors(r)).toEqual([])
    r.write(".chochin.yaml", "marker: CUSTOM\n")
    expect(lintErrors(r)).toEqual(["src/a.ts:1: marker names no record: ghost"])
  })

  it("readConfig immediately reflects creating and deleting comments.rule without modifying .chochin.yaml", () => {
    const r = repo().write(".chochin.yaml", "comments:\n  rule: EXTRA_RULES.md\n")
    expect(readConfig(r.root).errors).toContain("comments.rule EXTRA_RULES.md doesn't exist")
    r.write("EXTRA_RULES.md", "# Rules\n")
    expect(readConfig(r.root).errors).toEqual([])
    expect(readConfig(r.root).config.comments?.rule).toBe("EXTRA_RULES.md")
    r.remove("EXTRA_RULES.md")
    expect(readConfig(r.root).errors).toContain("comments.rule EXTRA_RULES.md doesn't exist")
  })

  it("readConfig rejects comments.rule pointing to a directory or trailing slash", () => {
    const r = repo()
    mkdirSync(join(r.root, "docs/rules-dir"), { recursive: true })
    r.write(".chochin.yaml", "comments:\n  rule: docs/rules-dir\n")
    expect(readConfig(r.root).errors).toContain("comments.rule docs/rules-dir must be a file")
    expect(readConfig(r.root).config.comments?.rule).toBeNull()

    r.write(".chochin.yaml", "comments:\n  rule: docs/rules-dir/\n")
    expect(readConfig(r.root).errors).toContain("comments.rule must be a file path inside the repo")
  })

  it("readConfig rejects records: '.' and Windows trailing-backslash tags path", () => {
    const r = repo().write(".chochin.yaml", 'records: "."\ntags: "docs\\\\chochin\\\\"\n')
    expect(readConfig(r.root).errors).toEqual([
      "records must be a path inside the repo",
      "tags must be a file path inside the repo",
    ])
  })

  it("readConfig rejects repeated interior slashes and skip entries with repeated trailing slashes still skip files", () => {
    const r = repo().write(".chochin.yaml", "records: docs//chochin/adr\ntags: docs//chochin/tags.yaml\n")
    expect(readConfig(r.root).errors).toEqual([
      "records must be a path inside the repo",
      "tags must be a file path inside the repo",
    ])

    const r2 = repo()
      .write(".chochin.yaml", 'skip: ["gen//"]\n')
      .write("gen/a.ts", "// ADR ghost: why\n")
    expect(lintErrors(r2)).toEqual([])
  })

  it("lint reports every broken setting, and nothing else until they're fixed", () => {
    const r = repo()
      .write(".chochin.yaml", "records: ../x\ncomments:\n  rule: missing.md\nskip: gen\ncolour: blue\n")
      .write("docs/chochin/adr/a.md", "not a record")
    expect(lintErrors(r)).toEqual([
      ".chochin.yaml: records must be a path inside the repo",
      ".chochin.yaml: comments.rule missing.md doesn't exist",
      ".chochin.yaml: skip must be a list of paths inside the repo",
      ".chochin.yaml: unknown setting colour; expected one of: records, tags, marker, comments, skip, briefing",
    ])
  })

  it("a broken config stops other commands with the reason", () => {
    const { code, err } = repo().write(".chochin.yaml", "skip: gen\n").cli("list")
    expect(code).toBe(1)
    expect(err).toBe(".chochin.yaml: skip must be a list of paths inside the repo")
  })

  it("`skip` normalizes leading ./ and hides a folder, not every path that starts with its name", () => {
    const r = repo()
      .write(".chochin.yaml", "comments:\nskip: [./gen]\n")
      .write("gen/a.ts", `// ADR ghost: why\n${LONG}`)
      .write("generated/b.ts", "// ADR ghost: why\n")
    expect(lintErrors(r)).toEqual(["generated/b.ts:1: marker names no record: ghost"])
    expect(r.cli("comments").out).not.toContain("gen/a.ts")
  })

  it.each(["[\"**/test/fixtures/**\"]", "[\"packages/*/test/fixtures/\"]", "[\"packages/*/test/fixtures/*.ts\"]"])(
    "`skip` takes globs as `scope` does: %s",
    (skip) => {
      const r = repo()
        .write(".chochin.yaml", `comments:\nskip: ${skip}\n`)
        .write("packages/a/test/fixtures/x.ts", `// ADR ghost: why\n${LONG}`)
        .write("packages/b/test/fixtures/y.ts", "// ADR ghost: why\n")
        .write("packages/b/test/real.ts", "// ADR ghost: why\n")
      expect(lintErrors(r)).toEqual(["packages/b/test/real.ts:1: marker names no record: ghost"])
      expect(r.cli("comments").out).not.toContain("fixtures")
    },
  )

  it.each(["skip: [**/fixtures/**]\n", "skip:\n  - **/fixtures/**\n"])(
    "an unquoted value that starts with * (a YAML alias) is a config error that names the file and says to quote it: %j",
    (skip) => {
      const message =
        '.chochin.yaml: Unresolved alias (the anchor must be set before the alias): */fixtures/**; a value that starts with * must be quoted, as in "**/fixtures/**"'
      const r = repo().write(".chochin.yaml", `comments:\n${skip}`).commit()
      r.write("src/a.ts", "x()\n")
      expect(lintErrors(r)).toEqual([message])
      expect(r.cli("list")).toMatchObject({ code: 1, err: message })
      expect(stopAfterWriting(r, tempDir())).toEqual({
        block: true,
        reason: expect.stringContaining(`\n  ${message}`),
      })
    },
  )

  it("chochin's own files (.chochin.yaml and sibling tags.yaml) are skipped by marker and comment scanning", () => {
    const r = repo()
      .write(".chochin.yaml", "# one\n# two\n# three\ncomments:\n")
      .write("docs/chochin/tags.yaml", `# one\n# two\n# three\n${TAGS}# ADR ghost: example\n`)
    expect(lintErrors(r)).toEqual([])
    const out = r.cli("comments").out
    expect(out).not.toContain(".chochin.yaml")
    expect(out).not.toContain("docs/chochin/tags.yaml")
  })

  it("`marker` sets the word pointers use", () => {
    const r = repo()
      .write(".chochin.yaml", "marker: '@decision'\n")
      .write("src/a.ts", "// @decision ghost: why\n// ADR other: why\n")
    expect(lintErrors(r)).toEqual(["src/a.ts:1: marker names no record: ghost"])
  })

  it("`marker` is one word with no colon", () => {
    expect(lintErrors(repo().write(".chochin.yaml", "marker: 'ADR:'\n"))).toEqual([
      ".chochin.yaml: marker must be one word with no colon, like ADR",
    ])
  })

  it("long comments are flagged only when it has a comments block", () => {
    const r = repo().write(".chochin.yaml", "").commit()
    r.write("src/a.ts", LONG)
    expect(stopAfterWriting(r, tempDir()).block).toBe(false)
  })
})

describe("comments:", () => {
  const flagged = (settings: string, content: string): string => {
    const r = repo().write(".chochin.yaml", settings).write("src/a.ts", "x()\n").commit()
    r.write("src/a.ts", content)
    return stopAfterWriting(r, tempDir()).reason
  }
  const FOUR = "// one\n// two\n// three\n// four\n"

  it("max-lines sets how long a comment may be", () => {
    expect(flagged("comments:\n  max-lines: 3\n", `${FOUR}x()\n`)).toContain("1 comment(s) longer than 3 lines")
    expect(flagged("comments:\n  max-lines: 4\n", `${FOUR}x()\n`)).toBe("")
  })

  it("near sets how far from a change an existing comment is flagged", () => {
    const blocks = (near: number): boolean => {
      const r = repo().write(".chochin.yaml", `comments:\n  near: ${near}\n`)
      r.write("src/a.ts", "// one\n// two\n// three\nx()\ny()\nz()\n").commit()
      r.write("src/a.ts", "// one\n// two\n// three\nx()\ny()\nchanged()\n")
      return stopAfterWriting(r, tempDir()).block
    }
    expect(blocks(2)).toBe(false)
    expect(blocks(3)).toBe(true)
  })

  it("why-tag marks a classified comment, skipped when it's only near a change", () => {
    const near = (settings: string): boolean => {
      const r = repo().write(".chochin.yaml", settings).write("src/a.ts", "// KEEP: one\n// two\n// three\nx()\n").commit()
      r.write("src/a.ts", "// KEEP: one\n// two\n// three\ny()\n")
      return stopAfterWriting(r, tempDir()).block
    }
    expect(near("comments:\n")).toBe(true)
    expect(near("comments:\n  why-tag: 'KEEP:'\n")).toBe(false)
    expect(
      repo()
        .write(".chochin.yaml", "comments:\n  why-tag: 'KEEP:'\n")
        .write("src/b.ts", "// KEEP: a reason\nx()\n")
        .cli("comments", "--why", "reason").out,
    ).toContain("src/b.ts:1")
  })

  it("exempt adds comment starts that never count, keeping the built-in ones", () => {
    expect(flagged("comments:\n  exempt: [TODO]\n", "// TODO one\n// TODO two\n// TODO three\nx()\n")).toBe("")
    expect(flagged("comments:\n  exempt: [TODO]\n", "/** one\n * two\n * three\n */\nx()\n")).toBe("")
    expect(flagged("comments:\n  exempt: [TODO]\n", `${LONG}`)).toContain("1 comment(s)")
  })

  it("without a rule, the message says the repo's comment rule", () => {
    expect(flagged("comments:\n", LONG)).toContain("Classify each one by the repo's comment rule before finishing")
  })

  it("lint reports each bad setting", () => {
    const r = repo().write(
      ".chochin.yaml",
      "comments:\n  max-lines: 0\n  near: -1\n  why-tag: ''\n  exempt: x\n  size: 3\n",
    )
    expect(lintErrors(r)).toEqual([
      ".chochin.yaml: comments.max-lines must be a whole number of at least 1",
      ".chochin.yaml: comments.near must be a whole number of at least 0",
      ".chochin.yaml: comments.why-tag must be some text",
      ".chochin.yaml: comments.exempt must be a list of comment starts",
      ".chochin.yaml: unknown setting comments.size; expected one of: rule, max-lines, near, why-tag, exempt",
    ])
  })
})

describe("commands that take paths", () => {
  it("run against the repo the paths are in, from anywhere", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Over there" })).write("src/a.ts", LONG)
    const out: string[] = []
    const io = { cwd: tempDir(), out: (l: string) => out.push(l), err: () => {} }
    expect(run(["for", join(r.root, "src/a.ts")], io)).toBe(0)
    expect(run(["comments", join(r.root, "src")], io)).toBe(0)
    expect(out.join("\n")).toContain("Over there")
    expect(out.join("\n")).toContain("src/a.ts:1  // one")
  })

  it("refuse paths in different repos", () => {
    const r = repo()
    const { code, err } = r.cli("for", "src", join(repo().root, "src"))
    expect(code).toBe(2)
    expect(err).toContain("the paths are in different repos; run chochin once per repo")
  })

  it("name a path that's in no ADR repo", () => {
    const outside = tempDir()
    const { code, err } = repo().cli("for", outside)
    expect(code).toBe(1)
    expect(err).toBe(`${outside} isn't inside an ADR repo (no .chochin.yaml at its git root)`)
  })

  it("locate() follows a symlink outside the repo that points into an opted-in repo file", () => {
    const r = repo()
    const outside = tempDir()
    const linkFile = join(outside, "linked-service.cs")
    symlinkSync(join(r.root, "src/service.cs"), linkFile)
    expect(locate(outside, linkFile)).toEqual({ root: r.root, rel: "src/service.cs" })
  })

  it("locate() safely returns null for non-existent paths outside any git repo and accepts filenames starting with ..", () => {
    const outside = tempDir()
    expect(locate(outside, "does/not/exist/file.ts")).toBeNull()
    expect(locate(outside, join(outside, "deeply/missing/dir/file.ts"))).toBeNull()
    expect(locate(outside, "/nonexistent-chochin-root-xyz/sub/file.ts")).toBeNull()
    const r = repo().write("..env", "SECRET=1\n")
    expect(locate(r.root, "..env")).toEqual({ root: r.root, rel: "..env" })
  })
})

describe("readTextFile", () => {
  it("handles empty files, >8KB UTF-8 files straddling the probe boundary, binaries, directories, and dangling symlinks", () => {
    const r = repo()
      .write("empty.txt", "")
      .write("small.txt", "hello")
      .write("large-utf8.txt", `${"a".repeat(8191)}提灯${"b".repeat(100)}`)
      .write("binary.bin", Buffer.concat([Buffer.from("abc\0def"), Buffer.alloc(16_384, 65)]))
    const dangling = join(r.root, "dangling.txt")
    symlinkSync(join(r.root, "does-not-exist.txt"), dangling)

    expect(readTextFile(join(r.root, "empty.txt"))).toBe("")
    expect(readTextFile(join(r.root, "small.txt"))).toBe("hello")
    expect(readTextFile(join(r.root, "large-utf8.txt"))).toBe(`${"a".repeat(8191)}提灯${"b".repeat(100)}`)
    expect(readTextFile(join(r.root, "binary.bin"))).toBeNull()
    expect(readTextFile(join(r.root, "src"))).toBeNull()
    expect(readTextFile(dangling)).toBeNull()
  })
})
