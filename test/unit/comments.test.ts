import { afterEach, describe, expect, it } from "vitest"
import { changedComments, scanComments, syntaxOf, type CommentSyntax } from "../../src/scan/comments.ts"
import { makeRepo, type RepoFixture } from "../fixture.ts"

const repos: RepoFixture[] = []
afterEach(() => repos.splice(0).forEach((r) => r.cleanup()))

function repo(): RepoFixture {
  const r = makeRepo()
  repos.push(r)
  return r
}

const LONG = "// one\n// two\n// three\n"

const starts = (content: string, syntax: CommentSyntax = "slash"): number[] =>
  scanComments("f", content, syntax, 3).map((b) => b.line)

describe("scanComments", () => {
  it("returns runs longer than two lines, with the first line and the full text", () => {
    const [block] = scanComments("f", `code()\n  ${LONG.replaceAll("\n//", "\n  //")}code()\n`, "slash", 3)
    expect(block).toEqual({ file: "f", line: 2, end: 4, first: "// one", text: "// one\n// two\n// three" })
  })

  it("ignores runs of two lines or fewer", () => {
    expect(starts("// one\n// two\ncode()\n// three\n")).toEqual([])
  })

  it("splits runs on a code line, a blank line or a directive", () => {
    expect(starts(`${LONG}\n${LONG}`)).toEqual([1, 5])
    expect(starts(`// @ts-check\n// one\n// two\n`)).toEqual([])
    expect(starts(`// eslint-disable-next-line x\n${LONG}`)).toEqual([2])
  })

  it("skips /// and /** */ API docs", () => {
    expect(starts("/// a\n/// b\n/// c\n")).toEqual([])
    expect(starts("/**\n * a\n * b\n */\n")).toEqual([])
  })

  it("returns a /* */ block of three lines or more", () => {
    expect(starts("/* a\n b\n c */\ncode()\n/* one line */\n")).toEqual([1])
  })

  it("doesn't count a trailing comment as a comment line", () => {
    expect(starts("a() // x\nb() // y\nc() // z\n")).toEqual([])
  })

  it("reads # comments for hash syntax and skips a shebang", () => {
    expect(starts("#!/bin/sh\n# a\n# b\n", "hash")).toEqual([])
    expect(starts("# a\n# b\n# c\nkey: v\n", "hash")).toEqual([1])
  })

  it("honors minLines", () => {
    expect(scanComments("f", "// WHY: a\n", "slash", 1)).toHaveLength(1)
  })
})

describe("syntaxOf", () => {
  it.each<[string, CommentSyntax | null]>([
    ["a/b.cs", "slash"],
    ["a/b.tsx", "slash"],
    ["contracts/main.tsp", "slash"],
    ["nginx/default.conf", "hash"],
    ["ci.yml", "hash"],
    ["svc/Dockerfile", "hash"],
    ["scripts/run.py", "hash"],
    ["cmd/main.go", "slash"],
    ["src/lib.rs", "slash"],
    ["src/App.java", "slash"],
    ["src/Button.jsx", "slash"],
    ["web/index.php", "slash"],
    ["src/Main.scala", "slash"],
    ["lib/app.dart", "slash"],
    ["build.gradle.kts", "slash"],
    ["ci/Jenkinsfile.groovy", "slash"],
    ["ios/View.m", "slash"],
    ["ios/View.mm", "slash"],
    ["scripts/build.ps1", "hash"],
    ["scripts/Tools.psm1", "hash"],
    ["infra/main.tf", "hash"],
    ["analysis/model.R", "hash"],
    ["tools/report.pl", "hash"],
    ["README.md", null],
    ["pkg/node_modules/x/index.js", null],
  ])("%s → %s", (file, syntax) => {
    expect(syntaxOf(file)).toBe(syntax)
  })
})

describe("comments command", () => {
  it("lists long blocks across the repo, or under the given paths", () => {
    const r = repo().write("src/a.ts", `x()\n${LONG}`).write("web/b.cs", LONG).write("web/c.md", LONG)
    expect(r.cli("comments").out.split("\n")).toEqual(["src/a.ts:2  // one", "web/b.cs:1  // one"])
    expect(r.cli("comments", "web").out).toBe("web/b.cs:1  // one")
  })

  it("with --diff, lists blocks with a changed line, untracked files included", () => {
    const r = repo()
      .write("src/kept.ts", LONG)
      .write("src/edited.ts", `${LONG}\nx()\n`)
      .write("src/beside.ts", `${LONG}x()\n`)
      .commit()
    r.write("src/edited.ts", "// one\n// TWO\n// three\n\nx()\n")
      .write("src/beside.ts", `${LONG}y()\n`)
      .write("src/new.ts", LONG)
    expect(r.cli("comments", "--diff", "HEAD").out.split("\n").sort()).toEqual([
      "src/edited.ts:1  // one",
      "src/new.ts:1  // one",
    ])
  })

  it("with --diff, catches a two-line comment grown to three", () => {
    const r = repo().write("src/a.ts", "// one\n// two\nx()\n").commit()
    r.write("src/a.ts", "// one\n// two\n// three\nx()\n")
    expect(r.cli("comments", "--diff", "HEAD").out).toBe("src/a.ts:1  // one")
  })

  it("with --diff, doesn't flag a moved file's unchanged comments", () => {
    const r = repo().write("src/a.ts", `${LONG}x()\n`).commit()
    r.git("mv", "src/a.ts", "src/b.ts")
    expect(r.cli("comments", "--diff", "HEAD").out).toBe("")
  })

  it("with --diff, flags a changed file whose name holds a space (git ends its +++ line with a TAB)", () => {
    const r = repo().write("src/foo bar.ts", "x()\n").write("src/plain.ts", "x()\n").commit()
    r.write("src/foo bar.ts", `${LONG}x()\n`).write("src/plain.ts", `${LONG}x()\n`)
    expect(r.cli("comments", "--diff", "HEAD").out.split("\n")).toEqual([
      "src/foo bar.ts:1  // one",
      "src/plain.ts:1  // one",
    ])
    expect(changedComments(r.root, "HEAD", 0, ["src/foo bar.ts"]).map((b) => b.file)).toEqual(["src/foo bar.ts"])
  })

  it("with --diff, ignores added lines starting with '++ ' so diff header parsing keeps tracking the real file", () => {
    const filler = "const spacer = 1\n".repeat(10)
    const r = repo().write("src/a.ts", `let count = 0\n${filler}x()\n`).commit()
    r.write("src/a.ts", `let count = 0\n++ count\n++ /dev/null\n${filler}${LONG}x()\n`)
    expect(r.cli("comments", "--diff", "HEAD").out).toBe("src/a.ts:14  // one")
  })

  it("with --why, finds tagged blocks of any length, filtered by every word", () => {
    const r = repo()
      .write("src/a.cs", "// WHY: Mongo drops the second $set\nx()\n")
      .write("src/b.ts", "// WHY: the CDN caches\n// redirects for a day\n")
      .write("src/c.ts", LONG)
    expect(r.cli("comments", "--why").out.split("\n")).toEqual([
      "src/a.cs:1  // WHY: Mongo drops the second $set",
      "src/b.ts:1  // WHY: the CDN caches",
    ])
    expect(r.cli("comments", "--why", "cdn", "REDIRECTS").out).toBe("src/b.ts:1  // WHY: the CDN caches")
  })

  it("rejects --diff with --why", () => {
    expect(repo().cli("comments", "--why", "--diff", "HEAD").code).toBe(2)
  })
})
