// Files git ignores (build output, dependencies) brief nothing when read or searched: no scope match, marker or rule.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { ignoredPaths } from "../../src/core/git.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { BUNDLE_PATH, makeRepo, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const MARKED = "// ADR a: the bundle keeps the rule\nexport const x = 1\n"

/** Record `a` (scope src/**) with its marker in an ignored bundle (the fixture ignores `ignored/`) and a tracked file. */
function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
    .write("docs/chochin/adr/a.md", record({ title: "Decision A" }))
    .write("lib/kept.ts", MARKED)
    .commit()
    .write("ignored/main-abc.js", MARKED)
}

function claude(dir: string, input: ClaudeHookInput): string {
  const raw = new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("post-read", input)
  return raw ? ((JSON.parse(raw) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput?.additionalContext ?? "") : ""
}

const grep = (r: RepoFixture, stdout: string): ClaudeHookInput => ({
  session_id: "s1",
  cwd: r.root,
  tool_name: "Bash",
  tool_use_id: "tu-1",
  tool_input: { command: "grep -rn rule ." },
  tool_response: { stdout },
})

const read = (r: RepoFixture, file: string): ClaudeHookInput => ({
  session_id: "s1",
  cwd: r.root,
  tool_name: "Read",
  tool_input: { file_path: join(r.root, file) },
})

describe("gitignored files brief nothing", () => {
  it("a search's lines from an ignored bundle brief no marker; the tracked file's lines still do", () => {
    const r = repo()
    expect(claude(stateDir(), grep(r, "./ignored/main-abc.js:1:// ADR a: the bundle keeps the rule\n"))).toBe("")
    const both = claude(stateDir(), grep(r, "./ignored/main-abc.js:1:// ADR a: x\n./lib/kept.ts:1:// ADR a: x\n"))
    expect(both).toContain("Decision A")
    expect(both).toContain("marker lib/kept.ts:1")
    expect(both).not.toContain("ignored/")
  })

  it("a Read of an ignored file briefs nothing", () => {
    const r = repo()
    expect(claude(stateDir(), read(r, "ignored/main-abc.js"))).toBe("")
  })

  it("a tracked file under an ignored folder is never ignored", () => {
    const r = repo()
    r.git("add", "-f", "ignored/main-abc.js")
    r.commit()
    expect(claude(stateDir(), read(r, "ignored/main-abc.js"))).toContain("Decision A")
  })

  it("fails open: when git cannot say, the file is briefed", () => {
    const r = repo().write("bad-index", "garbage\n")
    const saved = process.env.GIT_INDEX_FILE
    process.env.GIT_INDEX_FILE = join(r.root, "bad-index")
    try {
      expect(() => ignoredPaths(r.root, ["ignored/main-abc.js"])).toThrow()
      expect(claude(stateDir(), read(r, "ignored/main-abc.js"))).toContain("Decision A")
    } finally {
      if (saved === undefined) delete process.env.GIT_INDEX_FILE
      else process.env.GIT_INDEX_FILE = saved
    }
  })

  it("agy: a run_command that printed an ignored file's lines queues nothing", () => {
    const r = repo()
    const dir = stateDir()
    const out = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("post-read", {
      conversationId: "c1",
      workspacePaths: [r.root],
      cwd: r.root,
      toolCall: { id: "x1", name: "run_command", args: { CommandLine: "cat ignored/main-abc.js" } },
    })
    expect(out).toBe("{}")
    expect(new FileSessionStore(dir).read("c1").pending).toEqual([])
  })
})

describe("ignoredPaths", () => {
  it("lists the paths git ignores in one call, and none when it ignores none", () => {
    const r = repo()
    expect([...ignoredPaths(r.root, ["ignored/main-abc.js", "lib/kept.ts", "ignored/missing.js"])].sort()).toEqual([
      "ignored/main-abc.js",
      "ignored/missing.js",
    ])
    expect(ignoredPaths(r.root, ["lib/kept.ts"])).toEqual(new Set())
    expect(ignoredPaths(r.root, [])).toEqual(new Set())
  })
})
