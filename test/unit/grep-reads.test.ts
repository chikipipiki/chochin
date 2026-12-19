// G1: Claude Code's Grep tool in content mode is a read; its files come from the output lines.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter, type AgyHookInput } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, grepReadFiles, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { BUNDLE_PATH, makeRepo, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** The content-mode response Claude Code 2.1.353 returns (verified live): `filenames` is empty. */
function contentResponse(content: string): Record<string, unknown> {
  return { mode: "content", numFiles: 0, filenames: [], content, numLines: content.split("\n").length }
}

describe("grepReadFiles (G1)", () => {
  it("takes the paths from content lines with line numbers (the live shape)", () => {
    const r = repo().write("a.txt", "alpha one\nbeta\nalpha two\n")
    const res = contentResponse("a.txt:1:alpha one\na.txt:3:alpha two")
    expect(grepReadFiles({ output_mode: "content" }, res, r.root)).toEqual([join(r.root, "a.txt")])
  })

  it("takes them from lines without line numbers", () => {
    const r = repo().write("src/a.ts", "alpha\n").write("src/b.ts", "alpha\n")
    const res = contentResponse("src/a.ts:alpha\nsrc/b.ts:alpha")
    expect(grepReadFiles({ output_mode: "content" }, res, r.root)).toEqual([
      join(r.root, "src/a.ts"),
      join(r.root, "src/b.ts"),
    ])
  })

  it("uses the search path for a single-file search whose lines carry no path", () => {
    const r = repo()
    const res = contentResponse("class Service {\n  void DeleteAsync() {}")
    expect(grepReadFiles({ output_mode: "content", path: "src/service.cs" }, res, r.root)).toEqual([
      join(r.root, "src/service.cs"),
    ])
    expect(grepReadFiles({ output_mode: "content", path: "src/service.cs" }, contentResponse(""), r.root)).toEqual([])
  })

  it("resolves nested paths against the search path, then the cwd", () => {
    const r = repo().write("src/nested/deep/x.ts", "foo\n")
    const fromSearchPath = contentResponse("nested/deep/x.ts:1:foo")
    expect(grepReadFiles({ output_mode: "content", path: "src" }, fromSearchPath, r.root)).toEqual([
      join(r.root, "src/nested/deep/x.ts"),
    ])
    const fromCwd = contentResponse("src/nested/deep/x.ts:1:foo")
    expect(grepReadFiles({ output_mode: "content", path: "src" }, fromCwd, r.root)).toEqual([
      join(r.root, "src/nested/deep/x.ts"),
    ])
  })

  it("reads context lines (`-` separator), hyphenated names, group separators and absolute paths", () => {
    const r = repo().write("src/my-file.ts", "a\nb\nc\n").write("src/b.ts", "x\n").write("src/c.ts", "y\n")
    const res = contentResponse(
      ["src/my-file.ts-2-before", "src/my-file.ts:3:match", "--", "src/b.ts-9-ctx", `${join(r.root, "src/c.ts")}:1:y`].join(
        "\n",
      ),
    )
    expect(grepReadFiles({ output_mode: "content" }, res, r.root)).toEqual([
      join(r.root, "src/my-file.ts"),
      join(r.root, "src/b.ts"),
      join(r.root, "src/c.ts"),
    ])
  })

  it("is not a read in files_with_matches (the default) or count mode", () => {
    const r = repo().write("a.txt", "alpha\n")
    const names = { mode: "files_with_matches", numFiles: 1, filenames: ["a.txt"] }
    expect(grepReadFiles({ output_mode: "files_with_matches" }, names, r.root)).toEqual([])
    expect(grepReadFiles({}, names, r.root)).toEqual([])
    const counts = { mode: "count", numFiles: 1, filenames: [], content: "a.txt:1" }
    expect(grepReadFiles({ output_mode: "count" }, counts, r.root)).toEqual([])
  })

  it("gives a content line to the longest file prefix: build-docs.sh over build, a longer directory name", () => {
    const dir = stateDir()
    writeFileSync(join(dir, "build"), "x\n")
    writeFileSync(join(dir, "build-docs.sh"), "x\n")
    mkdirSync(join(dir, "build-x"))
    writeFileSync(join(dir, "build-x", "y.ts"), "x\n")
    const read = (content: string): string[] => grepReadFiles({ output_mode: "content" }, { content, numLines: 1 }, dir)
    expect(read("build-docs.sh:1:alpha")).toEqual([join(dir, "build-docs.sh")])
    expect(read("build-x/y.ts-2-beta")).toEqual([join(dir, "build-x", "y.ts")])
    expect(read("build:3:gamma-delta: x")).toEqual([join(dir, "build")])
  })

  it("ignores lines that name no file and a missing response", () => {
    const r = repo()
    expect(grepReadFiles({ output_mode: "content" }, contentResponse("nope:1:x\nNo matches found"), r.root)).toEqual([])
    expect(grepReadFiles({ output_mode: "content" }, undefined, r.root)).toEqual([])
  })
})

describe("the Grep tool through the Claude adapter (G1)", () => {
  function grep(r: RepoFixture, dir: string, toolInput: Record<string, unknown>, response: unknown): string {
    const input: ClaudeHookInput = {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Grep",
      tool_input: toolInput,
      tool_response: response,
    }
    const raw = new ClaudeAdapter({ stateDir: dir }).handle("post-read", input)
    return raw ? ((JSON.parse(raw) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput
      ?.additionalContext ?? "") : ""
  }

  it("briefs the records of files a content-mode Grep printed", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const out = grep(
      r,
      stateDir(),
      { pattern: "Delete", output_mode: "content", "-n": true },
      contentResponse("src/service.cs:2:  void DeleteAsync() {}"),
    )
    expect(out).toContain("a  [accepted]  Decision A")
  })

  it("tells a scoped rule compact (path and title), as a shell read does; a later Read gives its full text once", () => {
    const rule = "---\ntrigger: glob\nglobs: 'src/**'\n---\n\n# Service rule\n\nNever delete twice.\n"
    const r = repo().write(".agents/rules/service.md", rule).commit()
    const dir = stateDir()
    const search = (): string =>
      grep(r, dir, { pattern: "Delete", output_mode: "content" }, contentResponse("src/service.cs:2:  void DeleteAsync() {}"))
    const out = search()
    expect(out).toContain("--- .agents/rules/service.md: Service rule (read this rule file before changing what it covers)")
    expect(out).not.toContain("Never delete twice.")
    // The compact line is told once.
    expect(search()).toBe("")

    const read: ClaudeHookInput = {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Read",
      tool_input: { file_path: join(r.root, "src/service.cs") },
    }
    const readOnce = (): string => new ClaudeAdapter({ stateDir: dir }).handle("post-read", read)
    // Same session: the direct read after the compact line tells the body, once.
    expect(readOnce()).toContain("Never delete twice.")
    expect(readOnce()).toBe("")
    // After the full text, a search adds no compact line.
    expect(search()).toBe("")
  })

  it("a full rule told first holds back the compact line of a later search", () => {
    const rule = "---\ntrigger: glob\nglobs: 'src/**'\n---\n\n# Service rule\n\nNever delete twice.\n"
    const r = repo().write(".agents/rules/service.md", rule).commit()
    const dir = stateDir()
    const read: ClaudeHookInput = {
      session_id: "s1",
      cwd: r.root,
      tool_name: "Read",
      tool_input: { file_path: join(r.root, "src/service.cs") },
    }
    expect(new ClaudeAdapter({ stateDir: dir }).handle("post-read", read)).toContain("Never delete twice.")
    expect(
      grep(r, dir, { pattern: "Delete", output_mode: "content" }, contentResponse("src/service.cs:2:  void DeleteAsync() {}")),
    ).toBe("")
  })

  it("agy: a piped cat tells the rule compact; a later view_file tells its full text once", () => {
    const rule = "---\ntrigger: glob\nglobs: 'src/**'\n---\n\n# Service rule\n\nNever delete twice.\n"
    const r = repo().write(".agents/rules/service.md", rule).commit()
    const dir = stateDir()
    const base: AgyHookInput = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    const step = (name: string, args: Record<string, string>): string => {
      const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
      agy.handle("post-read", { ...base, toolCall: { name, args } })
      return agy.handle("pre-invocation", base)
    }
    const shell = step("run_command", { CommandLine: "cat src/service.cs | head -3" })
    expect(shell).toContain("Service rule (read this rule file before changing what it covers)")
    expect(shell).not.toContain("Never delete twice.")
    const view = step("view_file", { AbsolutePath: join(r.root, "src/service.cs") })
    expect(view).toContain("Never delete twice.")
    expect(step("view_file", { AbsolutePath: join(r.root, "src/service.cs") })).toBe("{}")
    expect(step("run_command", { CommandLine: "cat src/service.cs | head -3" })).toBe("{}")
  })

  it("briefs nothing for files_with_matches or count mode", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    expect(
      grep(r, dir, { pattern: "Delete" }, { mode: "files_with_matches", numFiles: 1, filenames: ["src/service.cs"] }),
    ).toBe("")
    expect(
      grep(r, dir, { pattern: "Delete", output_mode: "count" }, { mode: "count", filenames: [], content: "src/service.cs:1" }),
    ).toBe("")
  })
})
