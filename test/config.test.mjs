// @ts-check
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { run } from "../src/cli/index.mjs"
import { locate } from "../src/core/config.mjs"
import { claudeContext, claudeScope, handleClaudeEvent } from "../src/hooks/adapters/claude.mjs"
import { onStop } from "../src/hooks/lifecycle.mjs"
import { lint } from "../src/records/lint.mjs"
import { TAGS, makeRepo, record } from "./fixture.mjs"

/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
const preEdit = (input, opts) => handleClaudeEvent("pre-edit", input, opts)
/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
const postRead = (input, opts) => handleClaudeEvent("post-read", input, opts)
/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
const stop = (input, opts) =>
  onStop(
    { scope: claudeScope(input), workspaceDirs: input.cwd ? [input.cwd] : [], alreadyContinuing: Boolean(input.stop_hook_active) },
    claudeContext(opts),
  )

/** @type {(() => void)[]} */
const cleanups = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo() {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "chochin-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const LONG = "// one\n// two\n// three\nx()\n"

/** @param {ReturnType<typeof makeRepo>} r */
const lintErrors = (r) => lint(r.root).errors.map((e) => `${e.where}: ${e.message}`)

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
    /** @type {string[]} */
    const out = []
    const code = run(["-C", r.root, "list"], { cwd: tempDir(), out: (l) => out.push(l), err: () => {} })
    expect(code).toBe(0)
    expect(out.join("\n")).toContain("Over there")
  })

  it("-C needs an existing directory", () => {
    const { code, err } = repo().cli("-C", "nope", "list")
    expect(code).toBe(2)
    expect(err).toContain("-C needs an existing directory")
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

  it("lint reports every broken setting, and nothing else until they're fixed", () => {
    const r = repo()
      .write(".chochin.yaml", "records: ../x\ncomments:\n  rule: missing.md\nskip: gen\ncolour: blue\n")
      .write("docs/chochin/adr/a.md", "not a record")
    expect(lintErrors(r)).toEqual([
      ".chochin.yaml: records must be a path inside the repo",
      ".chochin.yaml: comments.rule missing.md doesn't exist",
      ".chochin.yaml: skip must be a list of paths inside the repo",
      ".chochin.yaml: unknown setting colour; expected one of: records, tags, marker, comments, skip",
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

  it("chochin's own files (.chochin.yaml and sibling tags.yaml) are skipped by marker scanning", () => {
    const r = repo()
      .write(".chochin.yaml", "# one\n# two\n# three\ncomments:\n")
      .write("docs/chochin/tags.yaml", `${TAGS}# ADR ghost: example\n`)
    expect(lintErrors(r)).toEqual([])
    const out = r.cli("comments").out
    expect(out).not.toContain(".chochin.yaml")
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
    expect(stop({ session_id: "s", cwd: r.root }, { stateDir: tempDir() }).block).toBe(false)
  })
})

describe("comments:", () => {
  /** @param {string} settings @param {string} content */
  const flagged = (settings, content) => {
    const r = repo().write(".chochin.yaml", settings).write("src/a.ts", "x()\n").commit()
    r.write("src/a.ts", content)
    return stop({ session_id: "s", cwd: r.root }, { stateDir: tempDir() }).reason
  }
  const FOUR = "// one\n// two\n// three\n// four\n"

  it("max-lines sets how long a comment may be", () => {
    expect(flagged("comments:\n  max-lines: 3\n", `${FOUR}x()\n`)).toContain("1 comment(s) longer than 3 lines")
    expect(flagged("comments:\n  max-lines: 4\n", `${FOUR}x()\n`)).toBe("")
  })

  it("near sets how far from a change an existing comment is flagged", () => {
    /** @param {number} near */
    const blocks = (near) => {
      const r = repo().write(".chochin.yaml", `comments:\n  near: ${near}\n`)
      r.write("src/a.ts", "// one\n// two\n// three\nx()\ny()\nz()\n").commit()
      r.write("src/a.ts", "// one\n// two\n// three\nx()\ny()\nchanged()\n")
      return stop({ session_id: "s", cwd: r.root }, { stateDir: tempDir() }).block
    }
    expect(blocks(2)).toBe(false)
    expect(blocks(3)).toBe(true)
  })

  it("why-tag marks a classified comment, skipped when it's only near a change", () => {
    /** @param {string} settings */
    const near = (settings) => {
      const r = repo().write(".chochin.yaml", settings).write("src/a.ts", "// KEEP: one\n// two\n// three\nx()\n").commit()
      r.write("src/a.ts", "// KEEP: one\n// two\n// three\ny()\n")
      return stop({ session_id: "s", cwd: r.root }, { stateDir: tempDir() }).block
    }
    expect(near("comments:\n")).toBe(true)
    expect(near("comments:\n  why-tag: 'KEEP:'\n")).toBe(false)
    expect(repo().write(".chochin.yaml", "comments:\n  why-tag: 'KEEP:'\n").write("src/b.ts", "// KEEP: a reason\nx()\n").cli("comments", "--why", "reason").out).toContain("src/b.ts:1")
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
    const r = repo().write(".chochin.yaml", "comments:\n  max-lines: 0\n  near: -1\n  why-tag: ''\n  exempt: x\n  size: 3\n")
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
    /** @type {string[]} */
    const out = []
    const io = { cwd: tempDir(), out: (/** @type {string} */ l) => out.push(l), err: () => {} }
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

  it("locate() safely returns null for non-existent paths outside any git repo and accepts filenames starting with ..", () => {
    const outside = tempDir()
    expect(locate(outside, "does/not/exist/file.ts")).toBeNull()
    expect(locate(outside, join(outside, "deeply/missing/dir/file.ts"))).toBeNull()
    expect(locate(outside, "/nonexistent-chochin-root-xyz/sub/file.ts")).toBeNull()
    const r = repo().write("..env", "SECRET=1\n")
    expect(locate(r.root, "..env")).toEqual({ root: r.root, rel: "..env" })
  })
})
