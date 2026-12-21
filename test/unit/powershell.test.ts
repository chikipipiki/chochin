// G4: Claude Code's PowerShell tool (Windows) goes through the shell snapshot, the read briefing and the failure path.
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { parsePowerShellCommand } from "../../src/hooks/powershell.ts"
import { makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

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

describe("parsePowerShellCommand (G4)", () => {
  const r0 = (): RepoFixture => repo().write("src/b.ts", "b\n").write("out.txt", "o\n")
  const reads = (r: RepoFixture, command: string): string[] =>
    parsePowerShellCommand(command, r.root).files.map((f) => f.slice(r.root.length + 1).replaceAll("\\", "/"))

  it("counts Get-Content and its aliases", () => {
    const r = r0()
    expect(reads(r, "Get-Content src/service.cs")).toEqual(["src/service.cs"])
    expect(reads(r, "gc -Path src/service.cs -TotalCount 5")).toEqual(["src/service.cs"])
    expect(reads(r, "get-content -LiteralPath:src/service.cs -Raw")).toEqual(["src/service.cs"])
    expect(reads(r, "cat 'src/service.cs'")).toEqual(["src/service.cs"])
    expect(reads(r, 'type "src/service.cs"')).toEqual(["src/service.cs"])
    expect(reads(r, "Get-Content src/service.cs,src/b.ts")).toEqual(["src/service.cs", "src/b.ts"])
  })

  it("counts Select-String printing lines, not with -Quiet", () => {
    const r = r0()
    expect(reads(r, "Select-String -Pattern Delete -Path src/service.cs")).toEqual(["src/service.cs"])
    expect(reads(r, "sls Delete src/service.cs")).toEqual(["src/service.cs"])
    expect(reads(r, "Select-String Delete src/service.cs -Quiet")).toEqual([])
    expect(reads(r, "Get-Content src/service.cs | Select-String Delete")).toEqual(["src/service.cs"])
  })

  it("counts git diff/show with content, as in POSIX shells", () => {
    const r = r0()
    expect(reads(r, "git diff src/service.cs")).toEqual(["src/service.cs"])
    expect(reads(r, "git diff --stat src/service.cs")).toEqual([])
    expect(reads(r, "git status src/service.cs")).toEqual([])
  })

  it("is not a read for anything else", () => {
    const r = r0()
    for (const command of [
      "Get-ChildItem src/service.cs",
      "Test-Path src/service.cs",
      "Remove-Item src/b.ts",
      "Set-Content src/b.ts 'x'",
      "Copy-Item src/service.cs src/c.ts",
      "npm test",
    ]) {
      expect(reads(r, command), command).toEqual([])
    }
  })

  it("treats git.exe like git", () => {
    const r = repo()
    expect(parsePowerShellCommand("git.exe status src/service.cs", r.root).files).toEqual([])
    expect(parsePowerShellCommand("git.exe diff src/service.cs", r.root).files).toEqual([join(r.root, "src/service.cs")])
  })

  it("makes the slugs of chochin show/new known by repo, as in POSIX shells; other subcommands mark nothing", () => {
    const r = r0()
    const known = (command: string): Record<string, string[]> =>
      Object.fromEntries(
        [...parsePowerShellCommand(command, join(r.root, "src"), { findRoot: (d) => (d.startsWith(r.root) ? r.root : null) })
          .knownSlugsByRoot].map(([root, slugs]) => [root.slice(r.root.length) || "/", slugs]),
      )
    expect(known("node C:/Users/me/.claude/plugins/chochin/lib/chochin.mjs show rec-a")).toEqual({ "/": ["rec-a"] })
    expect(known("npx chochin show rec-a rec-b")).toEqual({ "/": ["rec-a", "rec-b"] })
    expect(known("& chochin.cmd -C .. new rec-c --tags api")).toEqual({ "/": ["rec-c"] })
    expect(known(`chochin -C '${join(tmpdir(), "elsewhere")}' show rec-a`)).toEqual({})
    expect(known("npx chochin refs rec-a; chochin search cache")).toEqual({})
    // A chochin call is not a read of the words after it.
    expect(parsePowerShellCommand("chochin show service.cs", join(r.root, "src")).files).toEqual([])
  })

  it("follows Set-Location and skips redirection targets", () => {
    const r = r0()
    expect(reads(r, "Set-Location src; Get-Content service.cs")).toEqual(["src/service.cs"])
    expect(reads(r, "cd src && gc b.ts")).toEqual(["src/b.ts"])
    expect(reads(r, "Get-Content src/b.ts > out.txt")).toEqual(["src/b.ts"])
    expect(reads(r, "Get-Content src/b.ts >> out.txt; Get-Content src/b.ts 2>out.txt")).toEqual(["src/b.ts"])
  })
})

describe("the PowerShell tool through the Claude adapter (G4)", () => {
  interface Out {
    decision?: string
    reason?: string
    hookSpecificOutput?: { hookEventName?: string; additionalContext?: string }
  }
  function run(dir: string, event: "pre-shell" | "post-read" | "post-failure", input: ClaudeHookInput): Out {
    if (event === "pre-shell") pastClockSlack()
    const raw = new ClaudeAdapter({ stateDir: dir }).handle(event, input)
    return raw ? (JSON.parse(raw) as Out) : {}
  }
  const call = (r: RepoFixture, command: string): ClaudeHookInput => ({
    session_id: "s1",
    cwd: r.root,
    tool_name: "PowerShell",
    tool_use_id: "ps-1",
    tool_input: { command },
  })

  it("briefs on Get-Content, not on Get-ChildItem", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    expect(run(stateDir(), "post-read", call(r, "Get-ChildItem src/service.cs"))).toEqual({})
    const out = run(stateDir(), "post-read", call(r, "Get-Content src/service.cs"))
    expect(out.hookSpecificOutput?.additionalContext).toContain("a  [accepted]  Decision A")
  })

  it("snapshots before and checks the change after, like Bash", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    expect(run(dir, "pre-shell", call(r, "Set-Content src/service.cs 'x'"))).toEqual({})
    r.write("src/service.cs", "x\n")
    const out = run(dir, "post-read", call(r, "Set-Content src/service.cs 'x'"))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("apply to src/service.cs, which changed while your shell command ran")
  })

  it("a failing PowerShell call still gets the shell message, as PostToolUseFailure context", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const dir = stateDir()
    run(dir, "pre-shell", call(r, "./gen.ps1"))
    r.write("src/gen.ts", "x\n")
    const out = run(dir, "post-failure", { ...call(r, "./gen.ps1"), error: "Exit code 1" } as ClaudeHookInput)
    expect(out.decision).toBeUndefined()
    expect(out.hookSpecificOutput?.hookEventName).toBe("PostToolUseFailure")
    // Context, not a block: it does not lead with why it blocks.
    expect(out.hookSpecificOutput?.additionalContext).toContain("src/gen.ts changed while your shell command ran; these records apply")
    expect(out.hookSpecificOutput?.additionalContext).not.toContain("haven't seen yet")
  })
})
