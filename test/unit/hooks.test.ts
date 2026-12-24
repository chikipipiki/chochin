import { execFileSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  AgyAdapter,
  agyContext,
  agyScope,
  quotePath,
  type AgyAdapterOptions,
  type AgyHookInput,
} from "../../src/hooks/adapters/agy.ts"
import { BaseHarnessAdapter } from "../../src/hooks/adapters/base.ts"
import {
  ClaudeAdapter,
  claudeContext,
  claudeScope,
  defineCommand,
  type ClaudeHookInput,
} from "../../src/hooks/adapters/claude.ts"
import type {
  BriefingContribution,
  BriefingInput,
  BriefingMode,
  BriefingRenderOptions,
  BriefingSource,
  HarnessContext,
  HookEvent,
} from "../../src/hooks/briefing.ts"
import type { PreparedStopCheck, StopCheck, StopCheckInput } from "../../src/hooks/checks/base.ts"
import { LintStopCheck } from "../../src/hooks/checks/lint.ts"
import { HookEngine, createDefaultHookEngine, type StopDecision } from "../../src/hooks/engine.ts"
import { matchScopedRules, splitGlobs } from "../../src/hooks/rules.ts"
import { isChochinExecutable, parseShellCommand, type ParseShellOptions } from "../../src/hooks/shell.ts"
import { AdrBriefingSource, GUIDANCE_KEYS } from "../../src/hooks/sources/adr.ts"
import { FileSessionStore, seen, type PendingItem } from "../../src/hooks/state.ts"
import { locateRepos } from "../../src/hooks/workspace.ts"
import { BUNDLE_PATH, PLUGIN_DIR, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const filesIn = (cmd: string, cwd: string, opts?: ParseShellOptions): string[] =>
  parseShellCommand(cmd, cwd, opts).files
const slugsInChochinCommands = (cmd: string, cwd: string, opts?: ParseShellOptions): Map<string, string[]> =>
  parseShellCommand(cmd, cwd, opts).knownSlugsByRoot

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

function engine(dir?: string): HookEngine {
  return createDefaultHookEngine(new FileSessionStore(dir))
}

function claudePreEdit(input: ClaudeHookInput, opts: { stateDir?: string } = {}): string {
  const raw = new ClaudeAdapter({ platform: "linux", ...opts }).handle("pre-edit", input)
  if (!raw) return ""
  const parsed = JSON.parse(raw) as ClaudeHookOutput
  return parsed.hookSpecificOutput?.permissionDecisionReason ?? ""
}

function claudePostRead(input: ClaudeHookInput, opts: { stateDir?: string } = {}): string {
  const raw = new ClaudeAdapter({ platform: "linux", ...opts }).handle("post-read", input)
  if (!raw) return ""
  const parsed = JSON.parse(raw) as ClaudeHookOutput
  return parsed.hookSpecificOutput?.additionalContext ?? ""
}

function claudeStop(input: ClaudeHookInput, opts: { stateDir?: string } = {}): StopDecision {
  const raw = new ClaudeAdapter({ platform: "linux", ...opts }).handle("stop", input)
  if (!raw) return { block: false, reason: "" }
  const parsed = JSON.parse(raw) as ClaudeHookOutput
  return { block: parsed.decision === "block", reason: parsed.reason ?? "" }
}

const edit = (r: RepoFixture, file: string, session = "s1"): ClaudeHookInput => ({
  session_id: session,
  cwd: r.root,
  tool_input: { file_path: join(r.root, file) },
})

const read = (r: RepoFixture, file: string, agent?: string): ClaudeHookInput => ({
  session_id: "s1",
  agent_id: agent,
  cwd: r.root,
  tool_name: "Read",
  tool_input: { file_path: join(r.root, file) },
})

const bash = (r: RepoFixture, command: string): ClaudeHookInput => ({
  session_id: "s1",
  cwd: r.root,
  tool_name: "Bash",
  tool_input: { command },
})

interface AgyInjectOutput {
  injectSteps?: Array<{ systemMessage?: { systemMessage?: string } }>
}

interface AgyDecisionOutput {
  decision?: string
  reason?: string
}

interface ClaudeHookOutput {
  hookSpecificOutput?: {
    hookEventName?: string
    permissionDecision?: string
    permissionDecisionReason?: string
    additionalContext?: string
  }
  decision?: string
  reason?: string
}

const injectedText = (raw: string): string | null => {
  const parsed = JSON.parse(raw) as AgyInjectOutput
  return parsed.injectSteps?.[0]?.systemMessage?.systemMessage ?? null
}

const handleAgy = (
  event: "session-start" | "pre-edit" | "post-read" | "pre-invocation" | "stop",
  input: AgyHookInput,
  opts: AgyAdapterOptions = {},
): string => new AgyAdapter(opts).handle(event, input)

describe("pre-edit hook (claude)", () => {
  it("lists a record whose scope covers the file, with file path, reason, and follow rule", () => {
    const r = repo().write("docs/chochin/adr/by-scope.md", record({ title: "By scope", scope: ["src/**/*.cs"] }))
    const context = claudePreEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })
    expect(context.split("\n")).toEqual([
      "Edit paused once: read the records that apply to src/service.cs (full record: read the file path shown or run `chochin show <slug>`), then send the edit again, changed if it needs to be. These won't pause an edit again this session (`chochin for <path>` lists them).",
      "  by-scope  [accepted]  By scope — Do the thing.  (docs/chochin/adr/by-scope.md; scope src/**/*.cs)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintain skill).",
    ])
  })

  it("lists a record by a marker in the file", () => {
    const r = repo()
      .write("docs/chochin/adr/by-marker.md", record({ scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/service.cs", "// ADR by-marker: why\n")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })).toContain(
      "(docs/chochin/adr/by-marker.md; marker src/service.cs:1)",
    )
  })

  it("flags an undecided record as an open question", () => {
    const r = repo()
      .write("docs/chochin/adr/open.md", record({ status: "undecided" }))
      .write("src/service.cs", "// ADR open: why\n")
    const context = claudePreEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })
    expect(context).toContain("open  [undecided]")
    expect(context).toContain("An undecided record is an open question")
    expect(context).not.toContain("Follow the accepted records")
  })

  it("names a stale marker and its replacement", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new", scope: ["web/**"] }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"], scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/service.cs", "// ADR old: why\n")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })).toContain(
      "stale marker src/service.cs:1 names old (superseded by new); migrate it while you're here",
    )
  })

  it("pauses on each record once per session, so the re-sent edit passes", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).write("src/other.cs", "")
    const dir = stateDir()
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
    expect(claudePreEdit(edit(r, "src/other.cs"), { stateDir: dir })).toBe("")
    expect(claudePreEdit(edit(r, "src/other.cs", "s2"), { stateDir: dir })).toContain("a  [accepted]")
  })

  it("reads the records of the file's repo, not the session's", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const other = repo()
    expect(claudePreEdit({ ...edit(r, "src/service.cs"), cwd: other.root }, { stateDir: stateDir() })).toContain(
      "a  [accepted]",
    )
  })

  it("matches a file that doesn't exist yet against scopes", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePreEdit(edit(r, "src/new/thing.cs"), { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("handles NotebookEdit via notebook_path in addition to Edit/Write/MultiEdit", () => {
    const r = repo().write("docs/chochin/adr/nb.md", record({ scope: ["notebooks/**"] }))
    const adapter = new ClaudeAdapter({ stateDir: stateDir(), platform: "linux" })
    const raw = adapter.handle("pre-edit", {
      session_id: "s1",
      cwd: r.root,
      tool_name: "NotebookEdit",
      tool_input: { notebook_path: join(r.root, "notebooks/demo.ipynb") },
    })
    const out = JSON.parse(raw) as ClaudeHookOutput
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PreToolUse", permissionDecision: "deny" })
    expect(out.hookSpecificOutput?.permissionDecisionReason).toContain("nb  [accepted]")
    expect(out.hookSpecificOutput?.permissionDecisionReason).toContain("docs/chochin/adr/nb.md")
  })

  it.each<[string, (r: RepoFixture) => ClaudeHookInput]>([
    ["no record applies", (r) => edit(r, "README.md")],
    ["the file is in no repo", (r) => ({ ...edit(r, "x"), tool_input: { file_path: "/etc/hosts" } })],
    ["there's no file path", (r) => ({ session_id: "s1", cwd: r.root, tool_input: {} })],
  ])("prints nothing when %s", (_, input) => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePreEdit(input(r), { stateDir: stateDir() })).toBe("")
  })
})

describe("post-read hook (claude)", () => {
  it("briefs on the records for a file read with Read, including repo-relative ADR file path", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "A" }))
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: stateDir() }).split("\n")).toEqual([
      "Records that apply to what you just read (each is told once; full record: read the file path shown or run `chochin show <slug>`; `chochin for <path>` lists them again):",
      "  a  [accepted]  A — Do the thing.  (docs/chochin/adr/a.md; scope src/** matches src/service.cs)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintain skill).",
    ])
  })

  describe("each reason names what matched (the glob and its file, or the marker)", () => {
    // A record scoped to stores and queries, read by one shell command with a file under lib/ (the CMS session).
    const cms = (): RepoFixture =>
      repo()
        .write("src/queries/themes.ts", "export const q = 1\n")
        .write("src/lib/theme-utils.ts", "export const u = 1\n")
        .write("src/lib/marked.ts", "// ADR store: kept in the store\nexport const m = 1\n")
        .write("docs/chochin/adr/store.md", record({ title: "Store", scope: ["src/stores/**", "src/queries/**"] }))
        .commit()
    const storeLine = (out: string): string => out.split("\n").find((l) => l.startsWith("  store  [")) ?? ""

    it("a shell read of several files names the file a glob matched, not just the glob", () => {
      const r = cms()
      const out = claudePostRead(bash(r, "sed -n 1,60p src/lib/theme-utils.ts; cat src/queries/themes.ts"), {
        stateDir: stateDir(),
      })
      expect(storeLine(out)).toContain("(docs/chochin/adr/store.md; scope src/queries/** matches src/queries/themes.ts)")
      expect(storeLine(out)).not.toContain("src/stores/**")
      expect(storeLine(out)).not.toContain("theme-utils")
    })

    it("a marker names its file and line; a glob that matched nothing is not named", () => {
      const r = cms()
      const out = claudePostRead(read(r, "src/lib/marked.ts"), { stateDir: stateDir() })
      expect(storeLine(out)).toContain("(docs/chochin/adr/store.md; marker src/lib/marked.ts:1)")
    })

    it("a briefing queued by one read still names its file when a later read tells it", () => {
      const r = cms()
      const decision = `Decide it ${"with many words ".repeat(20)}now.`
      for (let i = 0; i < 40; i++) {
        r.write(`docs/chochin/adr/q${i}.md`, record({ title: `Queued ${i}`, decision, scope: ["src/queries/**"] }))
      }
      r.commit()
      const dir = stateDir()
      const first = claudePostRead(read(r, "src/queries/themes.ts"), { stateDir: dir })
      expect(storeLine(first)).toBe("")
      const later = claudePostRead(read(r, "src/lib/theme-utils.ts"), { stateDir: dir })
      expect(storeLine(later)).toContain("scope src/queries/** matches src/queries/themes.ts")
    })

    it("names at most two files per glob, and the edit pause (one file, named in its header) none", () => {
      const r = repo()
        .write("src/a.ts", "a\n")
        .write("src/b.ts", "b\n")
        .write("src/c.ts", "c\n")
        .write("docs/chochin/adr/a.md", record({ title: "A" }))
        .commit()
      const out = claudePostRead(bash(r, "cat src/a.ts src/b.ts src/c.ts"), { stateDir: stateDir() })
      expect(out).toContain("scope src/** matches src/a.ts, src/b.ts and 1 more)")
      expect(claudePreEdit(edit(r, "src/a.ts"), { stateDir: stateDir() })).toContain("(docs/chochin/adr/a.md; scope src/**)")
    })
  })

  it.each([
    "cat src/service.cs",
    "sed -n '1,40p' src/service.cs | head",
    "git blame src/service.cs",
    "grep -n Delete --include=x src/service.cs",
  ])("finds the files a Bash command names: %s", (command) => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePostRead(bash(r, command), { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("follows a cd inside the command to another repo", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const other = repo()
    const input = { ...bash(r, `cd ${r.root} && cat src/service.cs`), cwd: other.root }
    expect(claudePostRead(input, { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("skips directories and words that aren't files", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePostRead(bash(r, "grep -rn Delete src/ && echo src/nothing.cs"), { stateDir: stateDir() })).toBe("")
  })

  it("tells each record once per agent, and isolates 3 distinct subagent agent_ids", () => {
    const r = repo().write("docs/chochin/adr/a.md", record()).write("src/other.cs", "")
    const dir = stateDir()
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(claudePostRead(read(r, "src/other.cs"), { stateDir: dir })).toBe("")
    for (const grunt of ["grunt-1", "grunt-2", "grunt-3"]) {
      expect(claudePostRead(read(r, "src/service.cs", grunt), { stateDir: dir })).toContain("a  [accepted]")
      expect(claudePostRead(read(r, "src/other.cs", grunt), { stateDir: dir })).toBe("")
    }
  })

  it("shares what was told with the pre-edit hook, so an edit after a read isn't paused", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const dir = stateDir()
    claudePostRead(read(r, "src/service.cs"), { stateDir: dir })
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
  })

  it.each<[string, (r: RepoFixture) => ClaudeHookInput]>([
    ["reading the record", (r) => read(r, "docs/chochin/adr/a.md")],
    ["chochin show on it", (r) => bash(r, "chochin show a")],
    ["the vendored build's show on it", (r) => bash(r, "node tools/chochin.mjs show a")],
  ])("treats a record as known after %s", (_, known) => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const dir = stateDir()
    expect(claudePostRead(known(r), { stateDir: dir })).toBe("")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
  })

  it.each(["chochin refs a", "chochin set a --tags api", "chochin resolve a", "chochin deprecate a --reason x"])(
    "still pauses the first edit after %s, which takes the slug without showing the record",
    (cmd) => {
      const r = repo().write("docs/chochin/adr/a.md", record())
      const dir = stateDir()
      claudePostRead(bash(r, cmd), { stateDir: dir })
      const paused = claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })
      expect(paused).toContain("Edit paused once")
      expect(paused).toContain("Do the thing.")
    },
  )

  describe("path-scoped rules", () => {
    const RULE = '---\npaths:\n  - "src/**"\n---\n\n# Src rule\n\nDo X.\n'
    const withRules = (r: RepoFixture): RepoFixture =>
      r
        .write(".claude/rules/area/src.md", RULE)
        .write(".claude/rules/area/web.md", '---\npaths: ["web/**"]\n---\n\n# Web rule\n')
        .write(".claude/rules/global.md", "# Global rule\n")

    it("adds the rules a Bash read of several files matches, compact (path and title), each once, and again after a compaction", () => {
      const r = withRules(repo()).write("src/other.cs", "x\n")
      const dir = stateDir()
      expect(claudePostRead(bash(r, "cat src/service.cs src/other.cs"), { stateDir: dir }).split("\n")).toEqual([
        "Rules that apply to what you just read (each is told once):",
        "--- .claude/rules/area/src.md: Src rule (read this rule file before changing what it covers)",
      ])
      expect(claudePostRead(bash(r, "cat src/service.cs src/other.cs"), { stateDir: dir })).toBe("")
      new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("session-start", { session_id: "s1", cwd: r.root, source: "compact" })
      expect(claudePostRead(bash(r, "cat src/service.cs src/other.cs"), { stateDir: dir })).toContain("src.md: Src rule")
    })

    it.each(["cat src/service.cs", "head -n 20 src/service.cs", "sed -n '1,20p' src/service.cs", "cat src/a.cs; sed -n 2p src/service.cs"])(
      "leaves the rules to Claude Code on a one-file view, which it loads them for, and keeps them after a compaction: %s",
      (command) => {
        const r = withRules(repo()).write("src/other.cs", "x\n").write("src/a.cs", "a\n")
        const dir = stateDir()
        expect(claudePostRead(bash(r, command), { stateDir: dir })).toBe("")
        new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("session-start", { session_id: "s1", cwd: r.root, source: "compact" })
        // Chochin keeps a view's rules marked through a compaction, though Claude Code re-attaches only those for the files the compaction names.
        expect(claudePostRead(bash(r, "cat src/service.cs src/other.cs"), { stateDir: dir })).toBe("")
      },
    )

    it.each([
      "cat src/service.cs | head",
      "sed -i.bak -n 1p src/service.cs",
      "sed 1p src/service.cs",
      "tail -n 5 src/service.cs",
      "grep -n Delete src/service.cs",
      "head -50 src/service.cs 2>/dev/null",
      "cat src/service.cs > /tmp/x.cs",
      "sed -n '1,20p' src/service.cs 2>&1",
      "sed -n '/foo/,/bar/p' src/service.cs",
      "sed -n '/Delete/p' src/service.cs",
    ])(
      "tells them compact after a view Claude Code may not count as a read of one file: %s",
      (command) => {
        const r = withRules(repo())
        expect(claudePostRead(bash(r, command), { stateDir: stateDir() })).toContain("src.md: Src rule")
      },
    )

    it("still tells a rule a one-file view's file does not match, from another file of the same command", () => {
      const r = withRules(repo()).write("web/x.ts", "x\n").write("web/y.ts", "y\n")
      const out = claudePostRead(bash(r, "cat src/service.cs; cat web/x.ts web/y.ts"), { stateDir: stateDir() })
      expect(out).toContain("web.md: Web rule")
      expect(out).not.toContain("src.md: Src rule")
    })

    it("agy loads no rule itself: a one-file view's rules are queued for its next turn", () => {
      const r = withRules(repo()).write(".agents/rules/src.md", '---\ntrigger: glob\nglobs: "src/**"\n---\n\n# Agents src rule\n')
      const dir = stateDir()
      const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      handleAgy(
        "post-read",
        {
          conversationId: "conv-view",
          workspacePaths: [r.root],
          cwd: r.root,
          toolCall: { name: "run_command", args: { CommandLine: "cat src/service.cs" } },
        },
        opts,
      )
      const text = injectedText(handleAgy("pre-invocation", { conversationId: "conv-view" }, opts)) ?? ""
      expect(text).toContain("src.md: Src rule")
      expect(text).toContain("src.md: Agents src rule")
    })

    it("only marks them after a Read, which Claude Code answers with them itself", () => {
      const r = withRules(repo())
      const dir = stateDir()
      expect(claudePostRead(read(r, "src/service.cs"), { stateDir: dir })).toBe("")
      expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toBe("")
    })

    it("comes after the ADR briefing, from the read file's repo", () => {
      const r = withRules(repo()).write("docs/chochin/adr/a.md", record())
      const other = repo().write(".claude/rules/other.md", '---\npaths: ["src/**"]\n---\n\n# Other rule\n')
      r.write("src/other.cs", "x\n")
      const out = claudePostRead(
        { ...bash(r, `cd ${r.root} && cat src/service.cs src/other.cs`), cwd: other.root },
        { stateDir: stateDir() },
      )
      expect(out.indexOf("a  [accepted]")).toBeLessThan(out.indexOf("src.md: Src rule"))
      expect(out).not.toContain("Other rule")
    })
  })
})

describe("stop hook (claude)", () => {
  const broken = record({ scope: ["nowhere/**"] })

  it("passes a clean tree without linting", () => {
    const r = repo().write("docs/chochin/adr/a.md", broken).commit()
    expect(claudeStop({ cwd: r.root })).toEqual({ block: false, reason: "" })
  })

  it("blocks a changed tree with lint errors, listing them", () => {
    const r = repo().write("docs/chochin/adr/a.md", broken)
    const { block, reason } = claudeStop({ cwd: r.root })
    expect(block).toBe(true)
    expect(reason).toContain("docs/chochin/adr/a.md: scope glob matches no file: nowhere/**")
    expect(reason).toContain("chochin set")
  })

  it("lets the turn end once it has already blocked", () => {
    const r = repo().write("docs/chochin/adr/a.md", broken)
    expect(claudeStop({ cwd: r.root, stop_hook_active: true }).block).toBe(false)
  })

  it("doesn't block on warnings", () => {
    const r = repo()
      .write("docs/chochin/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/chochin/adr/new.md", record({ supersedes: ["old"] }))
      .write("src/a.ts", "// ADR old: why\n")
    expect(claudeStop({ cwd: r.root }).block).toBe(false)
  })

  describe("long comments", () => {
    const LONG = "// one\n// two\n// three\n"
    const input = (r: RepoFixture): ClaudeHookInput => ({ session_id: "s1", cwd: r.root })
    // H2: the comment check looks only at files the session wrote, so each test writes src/a.ts through pre-edit.
    const owned = (r: RepoFixture, dir = stateDir()): string => {
      claudePreEdit({ session_id: "s1", cwd: r.root, tool_input: { file_path: join(r.root, "src/a.ts") } }, { stateDir: dir })
      return dir
    }

    it("blocks on a long comment in the changes, pointing at flow 7", () => {
      const r = repo().write("src/a.ts", LONG)
      const { block, reason } = claudeStop(input(r), { stateDir: owned(r) })
      expect(block).toBe(true)
      expect(reason.split("\n")).toEqual([
        "1 comment(s) longer than 2 lines in or near your changes. Classify each one by the comment rule in RULES.md before finishing (chochin:maintain flow 7, Long comment):",
        "  src/a.ts:1  // one",
      ])
    })

    it("leaves out a file whose edit was paused and never sent again; the re-sent edit makes it the session's own", () => {
      // a covers src/**, so the first edit of src/a.ts pauses; another session then writes the long comment.
      const r = repo().write("docs/chochin/adr/a.md", record()).write("src/a.ts", "x()\n").commit()
      const dir = stateDir()
      expect(claudePreEdit(edit(r, "src/a.ts"), { stateDir: dir })).toContain("Edit paused once")
      r.write("src/a.ts", LONG)
      expect(claudeStop(input(r), { stateDir: dir })).toEqual({ block: false, reason: "" })
      expect(claudePreEdit(edit(r, "src/a.ts"), { stateDir: dir })).not.toContain("Edit paused once")
      const { block, reason } = claudeStop(input(r), { stateDir: dir })
      expect(block).toBe(true)
      expect(reason).toContain("src/a.ts:1  // one")
    })

    it("flags a WHY: block too, so the tag can't switch the check off", () => {
      const r = repo().write("src/a.ts", "// WHY: one\n// two\n// three\n")
      expect(claudeStop(input(r), { stateDir: owned(r) }).block).toBe(true)
    })

    const changedAfter = (gap: number, comment = LONG): RepoFixture => {
      const filler = "x()\n".repeat(gap - 1)
      const r = repo().write("src/a.ts", `${comment}${filler}x()\n`).commit()
      return r.write("src/a.ts", `${comment}${filler}y()\n`)
    }

    it("flags an untouched long comment within 13 lines of a change", () => {
      const r = changedAfter(13)
      const { block, reason } = claudeStop(input(r), { stateDir: owned(r) })
      expect(block).toBe(true)
      expect(reason).toContain("src/a.ts:1  // one")
    })

    it("ignores long comments further than 13 lines from the changes", () => {
      const r = changedAfter(14)
      expect(claudeStop(input(r), { stateDir: owned(r) }).block).toBe(false)
    })

    it("skips an untouched WHY: block near a change, since it's already classified", () => {
      const r = changedAfter(1, "// WHY: one\n// two\n// three\n")
      expect(claudeStop(input(r), { stateDir: owned(r) }).block).toBe(false)
    })

    it("flags a block once per session, and again once it's edited", () => {
      const r = repo().write("src/a.ts", LONG)
      const dir = owned(r)
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(true)
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(false)
      r.write("src/a.ts", "// one\n// two\n// three, edited\n")
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(true)
    })

    it("lists lint errors first, then the comments, in one reason", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken).write("src/a.ts", LONG)
      const { reason } = claudeStop(input(r), { stateDir: owned(r) })
      expect(reason.indexOf("scope glob matches no file")).toBeLessThan(reason.indexOf("src/a.ts:1"))
    })

    it("lets the turn end once it has already blocked", () => {
      const r = repo().write("src/a.ts", LONG)
      expect(claudeStop({ ...input(r), stop_hook_active: true }, { stateDir: owned(r) }).block).toBe(false)
    })
  })

  // stop_hook_active is set after any Stop hook's block (a test gate, /goal), not only chochin's: with a prompt_id as
  // the turn key the engine ignores it and blocks once per prompt and set of dirty repos.
  describe("with a prompt_id", () => {
    const LONG = "// one\n// two\n// three\n"
    const at = (r: RepoFixture, prompt: string | undefined, active: boolean): ClaudeHookInput => ({
      session_id: "s1",
      cwd: r.root,
      ...(prompt ? { prompt_id: prompt } : {}),
      stop_hook_active: active,
    })
    const write = (r: RepoFixture, dir: string): void => {
      claudePreEdit({ session_id: "s1", cwd: r.root, tool_input: { file_path: join(r.root, "src/a.ts") } }, { stateDir: dir })
      r.write("src/a.ts", LONG)
    }

    it("checks after another hook's block continued the turn", () => {
      const r = repo().write("src/a.ts", "x()\n").commit()
      const dir = stateDir()
      expect(claudeStop(at(r, "p1", false), { stateDir: dir }).block).toBe(false)
      write(r, dir)
      const { block, reason } = claudeStop(at(r, "p1", true), { stateDir: dir })
      expect(block).toBe(true)
      expect(reason).toContain("src/a.ts:1  // one")
    })

    it("does not block again right after its own block with nothing written; a write in between checks again", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const dir = stateDir()
      expect(claudeStop(at(r, "p1", false), { stateDir: dir }).block).toBe(true)
      expect(claudeStop(at(r, "p1", true), { stateDir: dir }).block).toBe(false)
      write(r, dir)
      expect(claudeStop(at(r, "p1", true), { stateDir: dir }).block).toBe(true)
    })

    it("blocks again on the next prompt", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const dir = stateDir()
      expect(claudeStop(at(r, "p1", false), { stateDir: dir }).block).toBe(true)
      expect(claudeStop(at(r, "p2", false), { stateDir: dir }).block).toBe(true)
    })

    it("without a prompt_id, stop_hook_active still lets the turn end", () => {
      const r = repo().write("src/a.ts", "x()\n").commit()
      const dir = stateDir()
      write(r, dir)
      expect(claudeStop(at(r, undefined, true), { stateDir: dir }).block).toBe(false)
      expect(claudeStop(at(r, undefined, false), { stateDir: dir }).block).toBe(true)
    })
  })
})

describe("session-start hook (claude)", () => {
  const sessionText = (dir: string): string | null =>
    engine().onSessionStart({ scope: { agentKey: null, sessionKey: null }, workspaceDirs: [dir] }, claudeContext({ platform: "linux" }))

  it("is silent outside any ADR repo", () => {
    expect(sessionText(stateDir())).toBeNull()
  })

  it("inside an ADR repo, says where the records are and discourages pre-fetching the full list", () => {
    const r = repo()
      .write("decisions/q.md", record({ status: "undecided" }))
      .write(".chochin.yaml", "records: decisions\n")
    const line = sessionText(join(r.root, "src")) ?? ""
    expect(line).toContain("records in decisions/ (chochin)")
    expect(line).toContain("do not list or pre-read all records up front")
    expect(line).toContain("`chochin search <topic>`")
    expect(line).not.toContain("chochin list")
    expect(line).not.toMatch(/open question\(s\)|\(1 now:/)
  })

  it("ends with targeted read commands as `chochin help` describes them (excluding bare list)", () => {
    const line = sessionText(repo().root) ?? ""
    const help = line.slice(line.indexOf("Targeted read commands (`chochin help` lists every command):"))
    for (const command of [
      "search <text>",
      "for <path>...",
      "for --diff <ref>",
      "show <slug>...",
      "refs <slug>",
    ]) {
      expect(help).toContain(`  chochin ${command}`)
    }
    expect(help).not.toContain("chochin list")
    expect(help).not.toContain("--markdown")
    expect(help).not.toContain("chochin new <slug>")
  })

  it("in a directory holding ADR repos, lists them, through symlinks", () => {
    const context = stateDir()
    mkdirSync(join(context, "repos"))
    symlinkSync(repo().root, join(context, "repos/web"))
    mkdirSync(join(context, "repos/plain"))
    const line = sessionText(context) ?? ""
    expect(line.split("\n").slice(0, 2)).toEqual([
      "These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:",
      "  repos/web: records in docs/chochin/adr/",
    ])
    expect(line).toContain("chochin -C <repo> search")
    expect(line).toContain("run as `chochin -C <repo> <command>`")
    expect(line).toContain("  chochin -C <repo> show <slug>...")
  })

  it("in an ADR repo that holds ADR repos, says where its own records are, then lists them", () => {
    const context = repo()
    symlinkSync(repo().write("docs/chochin/adr/q.md", record({ status: "undecided" })).root, join(context.root, "web"))
    const line = sessionText(context.root) ?? ""
    expect(line).toContain("`chochin search <topic>`")
    expect(line.split("\n").slice(2, 4)).toEqual([
      "The repos below it keep their own records, for their own files (chochin):",
      "  web: records in docs/chochin/adr/",
    ])
    expect(line).toContain("chochin -C <repo> search")
  })

  describe("the chochin command", () => {
    const envFile = (): string => join(stateDir(), "env.sh")

    it("is defined in the env file as a function running the plugin's Node bundle, once", () => {
      const file = envFile()
      writeFileSync(file, "export OTHER=1\n")
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file }, undefined, "linux")
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file }, undefined, "linux")
      expect(readFileSync(file, "utf8")).toBe(`export OTHER=1\nchochin() { node '/p/it'\\''s/lib/chochin.mjs' "$@"; }\n`)
    })

    it("inserts a leading newline when CLAUDE_ENV_FILE lacks a trailing newline", () => {
      const file = envFile()
      writeFileSync(file, "export OTHER=1")
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/plugin", CLAUDE_ENV_FILE: file }, undefined, "linux")
      expect(readFileSync(file, "utf8")).toBe(`export OTHER=1\nchochin() { node '/p/plugin/lib/chochin.mjs' "$@"; }\n`)
    })

    it("names a Windows plugin root with forward slashes", () => {
      const file = envFile()
      defineCommand({ CLAUDE_PLUGIN_ROOT: "C:\\Users\\v\\chochin", CLAUDE_ENV_FILE: file }, undefined, "linux")
      expect(readFileSync(file, "utf8")).toBe(`chochin() { node 'C:/Users/v/chochin/lib/chochin.mjs' "$@"; }\n`)
    })

    it("is not defined outside a plugin hook", () => {
      const file = envFile()
      defineCommand({ CLAUDE_ENV_FILE: file }, undefined, "linux")
      defineCommand({ CLAUDE_PLUGIN_ROOT: PLUGIN_DIR })
      expect(existsSync(file)).toBe(false)
    })
  })

  describe("after a compaction", () => {
    it("forgets the shown records, so the next read or edit briefs again", () => {
      const r = repo().write("docs/chochin/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })
      expect(claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })).toBe("")
      new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("session-start", { session_id: "s1", cwd: r.root, source: "compact" })
      expect(claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })).toContain("by-scope")
    })

    it("keeps the flagged comments and edited roots", () => {
      const r = repo().write("src/a.ts", "x()\n").commit()
      r.write("src/a.ts", "// one\n// two\n// three\nx()\n")
      const other = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
      const dir = stateDir()
      const input: ClaudeHookInput = { session_id: "s1", cwd: r.root }
      claudePreEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })
      expect(claudeStop(input, { stateDir: dir }).block).toBe(true)
      new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("session-start", { ...input, source: "compact" })
      const after = claudeStop(input, { stateDir: dir })
      expect(after.block).toBe(true)
      expect(after.reason).not.toContain("src/a.ts:1")
      expect(after.reason).toContain(`chochin lint found 1 error(s) in ${other.root}.`)
    })

    it("leaves the state alone on any other start", () => {
      const r = repo().write("docs/chochin/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })
      new ClaudeAdapter({ stateDir: dir, platform: "linux" }).handle("session-start", { session_id: "s1", cwd: r.root, source: "resume" })
      expect(claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })).toBe("")
    })
  })
})

describe("a session across several repos (claude)", () => {
  const broken = record({ scope: ["nowhere/**"] })

  it("tells a record once per repo, so a same-named one in another repo is still told", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const other = repo().write("docs/chochin/adr/a.md", record())
    const dir = stateDir()
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(claudePreEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })).toContain("a  [accepted]")
  })

  it("counts a record run through chochin -C as known in that repo only", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const other = repo().write("docs/chochin/adr/a.md", record())
    const dir = stateDir()
    claudePostRead(bash(r, `chochin -C ${other.root} show a`), { stateDir: dir })
    expect(claudePreEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })).toBe("")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
  })

  it("Stop checks every repo the session edited, naming the ones outside the cwd's", () => {
    const r = repo()
    const other = repo().write("docs/chochin/adr/a.md", broken)
    const dir = stateDir()
    claudePreEdit({ ...edit(other, "src/a.ts"), cwd: r.root }, { stateDir: dir })
    const { block, reason } = claudeStop({ session_id: "s1", cwd: r.root }, { stateDir: dir })
    expect(block).toBe(true)
    expect(reason).toContain(`chochin lint found 1 error(s) in ${other.root}.`)
  })

  it("Stop checks a subagent's edits too", () => {
    const r = repo()
    const other = repo().write("docs/chochin/adr/a.md", broken)
    const dir = stateDir()
    claudePreEdit({ ...edit(other, "src/a.ts"), cwd: r.root, agent_id: "sub1" }, { stateDir: dir })
    expect(claudeStop({ session_id: "s1", cwd: r.root }, { stateDir: dir }).block).toBe(true)
  })

  it("Stop leaves a repo the session only read", () => {
    const r = repo()
    const other = repo().write("docs/chochin/adr/a.md", broken)
    const dir = stateDir()
    claudePostRead({ ...read(other, "docs/chochin/adr/a.md"), cwd: r.root }, { stateDir: dir })
    expect(claudeStop({ session_id: "s1", cwd: r.root }, { stateDir: dir }).block).toBe(false)
  })

  it("Stop works from a cwd that isn't an ADR repo", () => {
    const other = repo().write("docs/chochin/adr/a.md", broken)
    const dir = stateDir()
    claudePreEdit({ ...edit(other, "src/a.ts"), cwd: stateDir() }, { stateDir: dir })
    expect(claudeStop({ session_id: "s1", cwd: stateDir() }, { stateDir: dir }).block).toBe(true)
  })
})

describe("Antigravity (agy) adapter & deferred delivery", () => {
  describe("SessionStart", () => {
    it("deduplicates workspacePaths + cwd, emits injectSteps, and quotes node '<bundle>' cliCmd", () => {
      const r = repo()
      const bundle = "/Users/dev/it's/plugins/chochin/lib/chochin.mjs"
      const raw = handleAgy(
        "session-start",
        {
          conversationId: "conv-1",
          workspacePaths: [r.root, r.root],
          cwd: join(r.root, "src"),
        },
        { stateDir: stateDir(), bundle, platform: "darwin" },
      )
      expect(agyScope({ conversationId: "conv-1" })).toEqual({ agentKey: "conv-1", sessionKey: "conv-1", parentSessionKey: null })
      expect(locateRepos([r.root, join(r.root, "src")])).toEqual([{ root: r.root, label: null }])
      const text = injectedText(raw)
      expect(text).toContain("This repo keeps its architecture decisions as records in docs/chochin/adr/ (chochin).")
      expect(text).toContain("node '/Users/dev/it'\\''s/plugins/chochin/lib/chochin.mjs' search <topic>")
      expect(text).toContain("maintain skill")
      expect(text).not.toContain("chochin:maintain")
      // chochin's own output and skill say `chochin …`, which is no command in agy's shell.
      expect(text).toContain(
          "`chochin` is not a command in this shell: wherever chochin's output or the maintain skill says `chochin <args>`, run `node '/Users/dev/it'\\''s/plugins/chochin/lib/chochin.mjs' <args>`.",
      )
    })

    it("says what `chochin` stands for in a multi-repo workspace too; Claude Code, where it is a command, does not", () => {
      const a = repo()
      const b = repo()
      const agy = injectedText(
        handleAgy(
          "session-start",
          { conversationId: "conv-alias", workspacePaths: [a.root, b.root], cwd: a.root },
          { stateDir: stateDir(), bundle: "/opt/chochin.mjs", platform: "darwin" },
        ),
      )
      expect(agy?.split("\n").at(-1)).toBe(
        "`chochin` is not a command in this shell: wherever chochin's output or the maintain skill says `chochin <args>`, run `node '/opt/chochin.mjs' <args>`.",
      )
      const claude = engine().onSessionStart({ scope: { agentKey: null, sessionKey: null }, workspaceDirs: [a.root] }, claudeContext({ platform: "linux" }))
      expect(claude).not.toContain("is not a command")
    })

    it("lists multiple distinct workspace repos when workspacePaths contains more than one ADR repo", () => {
      const a = repo()
      const b = repo()
      const raw = handleAgy(
        "session-start",
        { conversationId: "conv-multi", workspacePaths: [a.root, b.root], cwd: a.root },
        { stateDir: stateDir(), bundle: BUNDLE_PATH, platform: "darwin" },
      )
      const text = injectedText(raw)
      expect(text).toContain("These repos keep their architecture decisions as records (chochin).")
      expect(text).toContain(`  ${a.root}: records in docs/chochin/adr/`)
      expect(text).toContain(`  ${b.root}: records in docs/chochin/adr/`)
    })

    it("returns {} outside any ADR repo", () => {
      expect(
        handleAgy(
          "session-start",
          { conversationId: "conv-none", workspacePaths: [stateDir()], cwd: stateDir() },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      ).toBe("{}")
    })

    it("uses OS-appropriate quoting for cliCmd on POSIX and win32", () => {
      expect(quotePath("/opt/my'dir/chochin.mjs", "linux")).toBe("'/opt/my'\\''dir/chochin.mjs'")
      expect(quotePath('C:\\Users\\v\\my"dir\\chochin.mjs', "win32")).toBe('"C:\\Users\\v\\my\\"dir\\chochin.mjs"')
      expect(agyContext({ bundle: "C:\\chochin\\lib\\chochin.mjs", platform: "win32" }).cliCmd).toBe(
        'node "C:\\chochin\\lib\\chochin.mjs"',
      )
    })
  })

  describe("3-grunt (subagent) isolation", () => {
    it("delivers every applicable ADR at least once to each of 3 distinct conversationIds", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ title: "Decision A", scope: ["src/**"] }))
        .write("docs/chochin/adr/b.md", record({ title: "Decision B", scope: ["src/**"] }))
      const dir = stateDir()
      const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }

      for (const convId of ["grunt-conv-1", "grunt-conv-2", "grunt-conv-3"]) {
        expect(
          handleAgy(
            "post-read",
            {
              conversationId: convId,
              workspacePaths: [r.root],
              toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
            },
            opts,
          ),
        ).toBe("{}")

        const flushed = handleAgy("pre-invocation", { conversationId: convId }, opts)
        const text = injectedText(flushed)
        expect(text).toContain("a  [accepted]")
        expect(text).toContain("b  [accepted]")
        expect(handleAgy("pre-invocation", { conversationId: convId }, opts)).toBe("{}")
      }
    })
  })

  describe("deferred PostToolUse -> PreInvocation flush", () => {
    it("queues read_file, view_file, and run_command without marking shown, flushes on PreInvocation, then returns {}", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ title: "A", scope: ["src/service.cs"] }))
        .write("docs/chochin/adr/b.md", record({ title: "B", scope: ["src/b.ts"] }))
        .write("docs/chochin/adr/c.md", record({ title: "C", scope: ["src/c.ts"] }))
        .write("src/b.ts", "export const b = 1\n")
        .write("src/c.ts", "export const c = 2\n")
      const dir = stateDir()
      const store = new FileSessionStore(dir)
      const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-deferred"

      expect(
        handleAgy(
          "post-read",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ).toBe("{}")

      expect(
        handleAgy(
          "post-read",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "view_file", args: JSON.stringify({ AbsolutePath: join(r.root, "src/b.ts") }) },
          },
          opts,
        ),
      ).toBe("{}")

      expect(
        handleAgy(
          "post-read",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            cwd: r.root,
            toolCall: { name: "run_command", args: { CommandLine: "cat src/c.ts" } },
          },
          opts,
        ),
      ).toBe("{}")

      const beforeFlush = store.read(conv)
      expect(beforeFlush.shown).toEqual([])
      expect(beforeFlush.pending).toHaveLength(3)

      const firstFlush = handleAgy("pre-invocation", { conversationId: conv }, opts)
      const text = injectedText(firstFlush)
      // agy's queue is how every read is told, at the next turn: it keeps the plain header.
      expect(text?.startsWith("Records that apply to what you just read")).toBe(true)
      expect(text).toContain("a  [accepted]")
      expect(text).toContain("docs/chochin/adr/a.md")
      expect(text).toContain("b  [accepted]")
      expect(text).toContain("docs/chochin/adr/b.md")
      expect(text).toContain("c  [accepted]")
      expect(text).toContain("docs/chochin/adr/c.md")

      const afterFlush = store.read(conv)
      expect(afterFlush.pending).toEqual([])
      // The three records, and the once-per-agent guidance for accepted records.
      expect(afterFlush.shown).toHaveLength(4)
      expect(afterFlush.shown).toContain(GUIDANCE_KEYS.accepted)

      expect(handleAgy("pre-invocation", { conversationId: conv }, opts)).toBe("{}")
    })
  })

  describe("same-turn read_file + edit_file pre-edit guard", () => {
    it("denies edit_file ONCE with ADR A, the queued rule R ahead of it (H4), then PreInvocation has nothing left", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ title: "ADR A", scope: ["src/**"] }))
        .write(".agents/rules/src.md", '---\ntrigger: glob\nglobs: "src/**"\n---\n\n# Rule R\n\nFollow rule R.\n')
      const dir = stateDir()
      const store = new FileSessionStore(dir)
      const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-same-turn"

      expect(
        handleAgy(
          "post-read",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ).toBe("{}")
      expect(store.read(conv).pending.map((p) => p.sourceId).sort()).toEqual(["adr", "rules"])

      const denyOut = JSON.parse(
        handleAgy(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(denyOut.decision).toBe("deny")
      expect(denyOut.reason).toContain("a  [accepted]")
      expect(denyOut.reason).toContain("docs/chochin/adr/a.md")
      // H4: the pause carries what was queued, ahead of its own records; the record told by the pause is not repeated.
      expect(denyOut.reason).toContain("--- .agents/rules/src.md")
      const reason = denyOut.reason ?? ""
      expect(reason.indexOf("Follow rule R.")).toBeLessThan(reason.indexOf("Edit paused once"))
      expect(denyOut.reason).not.toContain("Records that apply")

      const allowOut = JSON.parse(
        handleAgy(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(allowOut).toEqual({ decision: "allow" })

      expect(handleAgy("pre-invocation", { conversationId: conv }, opts)).toBe("{}")
    })

    it("allows non-edit tools and supports write_file / replace_file_content (TargetFile)", () => {
      const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
      const opts: AgyAdapterOptions = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      expect(
        JSON.parse(
          handleAgy(
            "pre-edit",
            {
              conversationId: "c1",
              workspacePaths: [r.root],
              toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
            },
            opts,
          ),
        ),
      ).toEqual({ decision: "allow" })

      const deny = JSON.parse(
        handleAgy(
          "pre-edit",
          {
            conversationId: "c1",
            workspacePaths: [r.root],
            toolCall: { name: "replace_file_content", args: { TargetFile: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(deny.decision).toBe("deny")
      expect(deny.reason).toContain("a  [accepted]")
    })
  })

  describe("compaction reset", () => {
    it("resets shown, while keeping the queue (never shown), flagged comments and edited roots", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ scope: ["src/service.cs"] }))
        .write("docs/chochin/adr/b.md", record({ scope: ["src/b.ts"] }))
        .write("docs/chochin/adr/c.md", record({ scope: ["src/c.ts"] }))
        .write("src/b.ts", "x()\n")
        .commit()
      r.write("src/b.ts", "// one\n// two\n// three\nx()\n")
      const other = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
      const dir = stateDir()
      const store = new FileSessionStore(dir)
      const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-compact"

      // Paused once, then re-sent: only the re-sent edit makes the file the session's own.
      for (let i = 0; i < 2; i++) {
        handleAgy(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        )
      }
      handleAgy(
        "pre-edit",
        {
          conversationId: conv,
          workspacePaths: [r.root],
          toolCall: { name: "edit_file", args: { Path: join(other.root, "src/service.cs") } },
        },
        opts,
      )
      handleAgy(
        "post-read",
        {
          conversationId: conv,
          workspacePaths: [r.root],
          toolCall: { name: "read_file", args: { Path: join(r.root, "src/b.ts") } },
        },
        opts,
      )
      for (let i = 0; i < 2; i++) {
        handleAgy(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/b.ts") } },
          },
          opts,
        )
      }
      // The pause told b, so its queued copy is gone (H4); a read of another file leaves something queued.
      handleAgy(
        "post-read",
        {
          conversationId: conv,
          workspacePaths: [r.root],
          toolCall: { name: "read_file", args: { Path: join(r.root, "src/c.ts") } },
        },
        opts,
      )
      const firstStop = JSON.parse(
        handleAgy("stop", { conversationId: conv, workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL" }, opts),
      ) as AgyDecisionOutput
      expect(firstStop.decision).toBe("continue")
      expect(firstStop.reason).toContain("src/b.ts:1")
      expect(firstStop.reason).toContain(other.root)

      const beforeCompact = store.read(conv)
      expect(beforeCompact.shown.length).toBeGreaterThan(0)
      expect(beforeCompact.pending.length).toBeGreaterThan(0)
      expect(beforeCompact.flagged.length).toBeGreaterThan(0)
      expect(beforeCompact.roots).toContain(other.root)

      handleAgy("session-start", { conversationId: conv, workspacePaths: [r.root], isCompact: true }, opts)

      const afterCompact = store.read(conv)
      expect(afterCompact.shown).toEqual([])
      expect(afterCompact.pending).toEqual(beforeCompact.pending)
      expect(afterCompact.flagged).toEqual(beforeCompact.flagged)
      expect(afterCompact.roots).toEqual(beforeCompact.roots)

      // What was queued was never shown, so the compaction took nothing of it: the next turn tells it.
      expect(injectedText(handleAgy("pre-invocation", { conversationId: conv }, opts))).toContain("c  [accepted]")
      expect(handleAgy("pre-invocation", { conversationId: conv }, opts)).toBe("{}")

      const afterEdit = JSON.parse(
        handleAgy(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(afterEdit.decision).toBe("deny")
      expect(afterEdit.reason).toContain("a  [accepted]")

      const secondStop = JSON.parse(
        handleAgy("stop", { conversationId: conv, workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL" }, opts),
      ) as AgyDecisionOutput
      expect(secondStop.decision).toBe("continue")
      expect(secondStop.reason).not.toContain("src/b.ts:1")
      expect(secondStop.reason).toContain(other.root)
    })
  })

  describe("Stop guards", () => {
    const broken = record({ scope: ["nowhere/**"] })

    it("returns decision: continue on terminationReason: NO_TOOL_CALL when lint errors exist", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgy(
          "stop",
          {
            conversationId: "s-stop",
            workspacePaths: [r.root],
            terminationReason: "NO_TOOL_CALL",
            continuationActive: false,
            fullyIdle: true,
          },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      ) as AgyDecisionOutput
      expect(out.decision).toBe("continue")
      expect(out.reason).toContain("docs/chochin/adr/a.md: scope glob matches no file: nowhere/**")
    })

    it.each<[string, Partial<AgyHookInput>]>([
      ["terminationReason: USER_CANCELED", { terminationReason: "USER_CANCELED" }],
      ["terminationReason: ERROR", { terminationReason: "ERROR" }],
      ["terminationReason: MAX_INVOCATIONS", { terminationReason: "MAX_INVOCATIONS" }],
    ])("returns decision: allow on %s", (_, overrides) => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgy(
          "stop",
          { conversationId: "s-allow", workspacePaths: [r.root], ...overrides },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      ) as AgyDecisionOutput
      expect(out).toEqual({ decision: "allow" })
    })

    it("treats fullyIdle: false as no handover (active subagents / non-daemon tasks) and returns decision: allow", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgy(
          "stop",
          { conversationId: "s-busy", workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL", fullyIdle: false },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      ) as AgyDecisionOutput
      expect(out).toEqual({ decision: "allow" })
    })

    it("ignores empty lastUserInput as a turn key so continuationActive: true allows Stop", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const opts: AgyAdapterOptions = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      const allow = JSON.parse(
        handleAgy(
          "stop",
          {
            conversationId: "s-empty-turn",
            workspacePaths: [r.root],
            terminationReason: "NO_TOOL_CALL",
            lastUserInput: "",
            continuationActive: true,
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(allow).toEqual({ decision: "allow" })
      const cont = JSON.parse(
        handleAgy(
          "stop",
          {
            conversationId: "s-empty-turn",
            workspacePaths: [r.root],
            terminationReason: "NO_TOOL_CALL",
            lastUserInput: "",
            continuationActive: false,
          },
          opts,
        ),
      ) as AgyDecisionOutput
      expect(cont.decision).toBe("continue")
    })

    it("skips onPostRead for READ_TOOLS when input.error is non-empty", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
        .write("src/a.ts", "export const a = 1\n")
        .commit()
      const opts: AgyAdapterOptions = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      const base = { conversationId: "s-read-err", workspacePaths: [r.root], cwd: r.root }
      handleAgy(
        "post-read",
        {
          ...base,
          toolCall: { name: "read_file", args: { Path: join(r.root, "src/a.ts") } },
          error: "file does not exist",
        },
        opts,
      )
      expect(handleAgy("pre-invocation", base, opts)).toBe("{}")
    })

    it("never loops on identical lint errors within the same user turn even if continuationActive is omitted", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const opts: AgyAdapterOptions = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      const turn1: AgyHookInput = {
        conversationId: "s-loop",
        workspacePaths: [r.root],
        terminationReason: "NO_TOOL_CALL",
        lastUserInput: "turn 1",
      }
      expect((JSON.parse(handleAgy("stop", turn1, opts)) as AgyDecisionOutput).decision).toBe("continue")
      expect(JSON.parse(handleAgy("stop", turn1, opts))).toEqual({ decision: "allow" })
      const turn2: AgyHookInput = { ...turn1, lastUserInput: "turn 2" }
      expect((JSON.parse(handleAgy("stop", turn2, opts)) as AgyDecisionOutput).decision).toBe("continue")
    })

    it("blocks at most once per turn when Stop #1 has both a lint error and a long comment", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", broken)
        .write("src/a.ts", "// one\n// two\n// three\nx()\n")
      const opts: AgyAdapterOptions = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      const turn1: AgyHookInput = {
        conversationId: "s-both",
        workspacePaths: [r.root],
        terminationReason: "NO_TOOL_CALL",
        lastUserInput: "turn 1",
      }
      handleAgy(
        "pre-edit",
        { conversationId: "s-both", workspacePaths: [r.root], toolCall: { name: "edit_file", args: { Path: join(r.root, "src/a.ts") } } },
        opts,
      )
      const first = JSON.parse(handleAgy("stop", turn1, opts)) as AgyDecisionOutput
      expect(first.decision).toBe("continue")
      expect(first.reason).toContain("scope glob matches no file")
      expect(first.reason).toContain("src/a.ts:1")

      const second = JSON.parse(handleAgy("stop", turn1, opts)) as AgyDecisionOutput
      expect(second).toEqual({ decision: "allow" })
    })

    it("omits ' in <root>' on single-repo Stop when both workspacePaths and cwd point inside the same repo", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgy(
          "stop",
          {
            conversationId: "s-single-where",
            workspacePaths: [r.root],
            cwd: join(r.root, "src"),
            terminationReason: "NO_TOOL_CALL",
          },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      ) as AgyDecisionOutput
      expect(out.decision).toBe("continue")
      expect(out.reason).not.toContain(` in ${r.root}`)
      expect(out.reason).toContain("lint found 1 error(s).")
    })
  })
})

describe("generalized rules.ts & two-pass mirror dedupe", () => {
  it("splitGlobs splits comma-separated globs at brace-depth 0", () => {
    expect(splitGlobs("**/*.{ts,tsx}, src/**/*.js")).toEqual(["**/*.{ts,tsx}", "src/**/*.js"])
    expect(splitGlobs("a/{b,{c,d}}.ts , e/*.md")).toEqual(["a/{b,{c,d}}.ts", "e/*.md"])
  })

  it("matches .agents/rules/*.md with trigger: glob and brace-containing comma globs, ignoring other triggers", () => {
    const r = repo()
      .write(
        ".agents/rules/ts-js.md",
        '---\ntrigger: glob\nglobs: "**/*.{ts,tsx}, src/**/*.js"\n---\n\n# TS/JS rule\n\nUse strict types.\n',
      )
      .write(".agents/rules/always.md", "---\ntrigger: always_on\nglobs: '**/*'\n---\n\n# Always\n")
      .write(".agents/rules/manual.md", "---\ntrigger: manual\nglobs: '**/*'\n---\n\n# Manual\n")
      .write(".agents/rules/model.md", "---\ntrigger: model_decision\nglobs: '**/*'\n---\n\n# Model\n")
      .write(".agents/rules/no-fm.md", "# Plain markdown without frontmatter\n")

    expect(matchScopedRules(r.root, ["web/App.tsx"]).items.map((i) => i.data.file)).toEqual([".agents/rules/ts-js.md"])
    expect(matchScopedRules(r.root, ["src/util.js"]).items.map((i) => i.data.file)).toEqual([".agents/rules/ts-js.md"])
    expect(matchScopedRules(r.root, ["README.md"]).items).toEqual([])
  })

  it("reads .claude/rules paths as Claude Code does: a YAML list or a comma string, a slash-free glob at any depth", () => {
    const r = repo()
      .write(".claude/rules/list.md", '---\npaths: ["src/**/*.ts", "lib/**/*.ts"]\n---\n\n# List form\n')
      .write(".claude/rules/comma.md", '---\npaths: "src/**/*.ts, lib/**/*.ts"\n---\n\n# Comma form\n')
      .write(".claude/rules/anywhere.md", '---\npaths: ["*.md"]\n---\n\n# Any depth\n')
      .write(".claude/rules/rooted.md", '---\npaths: ["/*.txt"]\n---\n\n# Root only\n')
      .write(".claude/rules/dir.md", '---\npaths: ["src/components/*.tsx"]\n---\n\n# Components\n')
    const files = (rel: string): string[] => matchScopedRules(r.root, [rel]).items.map((i) => i.data.file as string)
    expect(files("src/a.ts")).toEqual([".claude/rules/comma.md", ".claude/rules/list.md"])
    expect(files("lib/b.ts")).toEqual([".claude/rules/comma.md", ".claude/rules/list.md"])
    expect(files("docs/guide/x.md")).toEqual([".claude/rules/anywhere.md"])
    expect(files("x.md")).toEqual([".claude/rules/anywhere.md"])
    expect(files("notes.txt")).toEqual([".claude/rules/rooted.md"])
    expect(files("docs/notes.txt")).toEqual([])
    expect(files("src/components/a.tsx")).toEqual([".claude/rules/dir.md"])
    expect(files("web/src/components/a.tsx")).toEqual([])
  })

  it("leaves .agents/rules globs as written: a slash-free glob matches at the root only", () => {
    const r = repo().write(".agents/rules/ts.md", '---\ntrigger: glob\nglobs: "*.ts"\n---\n\n# TS\n')
    expect(matchScopedRules(r.root, ["top.ts"]).items).toHaveLength(1)
    expect(matchScopedRules(r.root, ["src/a.ts"]).items).toEqual([])
  })

  it("evaluates negation globs in order across .claude/rules and .agents/rules", () => {
    const r = repo()
      .write(".claude/rules/no-tests.md", '---\npaths: ["src/**/*.ts", "!*.test.ts"]\n---\n\n# No tests\n')
      .write(
        ".claude/rules/mixed-neg.md",
        '---\npaths: ["src/**/*.ts", "!/src/generated/**"]\n---\n\n# Mixed rooted neg\n',
      )
      .write(
        ".claude/rules/mixed-pos.md",
        '---\npaths: ["/src/**/*.ts", "!src/generated/**"]\n---\n\n# Mixed rooted pos\n',
      )
      .write(
        ".claude/rules/reincluded.md",
        '---\npaths: ["src/**/*.ts", "!src/generated/**", "src/generated/keep.ts"]\n---\n\n# Reincluded\n',
      )
      .write(".claude/rules/neg-only.md", '---\npaths: ["!*.test.ts"]\n---\n\n# Neg only\n')
      .write(".claude/rules/bare-bang.md", '---\npaths: ["src/**/*.ts", "!"]\n---\n\n# Bare bang\n')
      .write(
        ".agents/rules/neg-agents.md",
        '---\ntrigger: glob\nglobs: "src/**/*.ts, !src/generated/**"\n---\n\n# Agents neg\n',
      )
      .write(".claude/rules/extglob.md", '---\npaths: ["!(dist|build)/**/*.ts"]\n---\n\n# Extglob\n')
      .write(".claude/rules/extglob-base.md", '---\npaths: ["!(*.test.ts)"]\n---\n\n# Extglob base\n')
      .write(".claude/rules/no-ancestor-match.md", '---\npaths: ["**/*.md", "!**/tmp/**", "!**/var/**"]\n---\n\n# No ancestor\n')
    const files = (rel: string): string[] => matchScopedRules(r.root, [rel]).items.map((i) => i.data.file as string)

    expect(files("src/a.ts")).toContain(".claude/rules/no-tests.md")
    expect(files("src/a.test.ts")).not.toContain(".claude/rules/no-tests.md")
    expect(files("src/sub/b.test.ts")).not.toContain(".claude/rules/no-tests.md")
    expect(files("README.md")).toEqual([".claude/rules/extglob-base.md", ".claude/rules/no-ancestor-match.md"])

    expect(files("src/a.ts")).toContain(".claude/rules/mixed-neg.md")
    expect(files("src/generated/a.ts")).not.toContain(".claude/rules/mixed-neg.md")
    expect(files("src/a.ts")).toContain(".claude/rules/mixed-pos.md")
    expect(files("src/generated/a.ts")).not.toContain(".claude/rules/mixed-pos.md")

    expect(files("src/generated/drop.ts")).not.toContain(".claude/rules/reincluded.md")
    expect(files("src/generated/keep.ts")).toContain(".claude/rules/reincluded.md")

    expect(files("src/a.ts")).not.toContain(".claude/rules/neg-only.md")
    expect(files("src/a.test.ts")).not.toContain(".claude/rules/neg-only.md")

    expect(files("src/a.ts")).toContain(".claude/rules/bare-bang.md")

    expect(files("src/a.ts")).toContain(".agents/rules/neg-agents.md")
    expect(files("src/generated/a.ts")).not.toContain(".agents/rules/neg-agents.md")

    expect(files("src/a.ts")).toContain(".claude/rules/extglob.md")
    expect(files("dist/a.ts")).not.toContain(".claude/rules/extglob.md")
    expect(files("build/a.ts")).not.toContain(".claude/rules/extglob.md")
    expect(files("src/a.ts")).toContain(".claude/rules/extglob-base.md")
    expect(files("src/a.test.ts")).not.toContain(".claude/rules/extglob-base.md")

    // Relative negation (!**/tmp/**, !**/var/**) must match only repo-relative paths, not ancestor dirs of r.root.
    expect(files("README.md")).toContain(".claude/rules/no-ancestor-match.md")
    expect(files("tmp/notes.md")).not.toContain(".claude/rules/no-ancestor-match.md")
  })

  it("discovers nested rule files under .claude/rules/nested/sub.md", () => {
    const r = repo().write(
      ".claude/rules/nested/sub.md",
      '---\npaths:\n  - "src/**"\n---\n\n# Nested rule\n\nApplies recursively.\n',
    )
    expect(matchScopedRules(r.root, ["src/service.cs"]).items.map((i) => i.data.file)).toEqual([
      ".claude/rules/nested/sub.md",
    ])
  })

  it("isolates malformed rule files so broken YAML or empty globs never break valid rules or ADR briefings", () => {
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
      .write(".agents/rules/broken-yaml.md", "---\ntrigger: [unterminated\n---\n\n# Broken\n")
      .write(".agents/rules/empty-glob.md", "---\ntrigger: glob\nglobs: ''\n---\n\n# Empty glob\n")
      .write(".agents/rules/empty-body.md", "---\ntrigger: glob\nglobs: 'src/**'\n---\n   \n")
      .write(".agents/rules/good.md", "---\ntrigger: glob\nglobs: 'src/**'\n---\n\n# Good rule\n")

    const dir = stateDir()
    const out = claudePostRead(bash(r, "cat src/service.cs"), { stateDir: dir })
    expect(out).toContain("a  [accepted]")
    expect(out).toContain("good.md: Good rule")
    expect(out).not.toContain("# Broken")
    expect(out).not.toContain("# Empty glob")
  })

  it("mirror-dedupes identical stripped bodies across .claude/rules and .agents/rules", () => {
    const body = "# Shared Rule\n\nNever bypass the boundary."
    const r = repo()
      .write(".claude/rules/foo.md", `---\npaths:\n  - "src/**"\n---\n\n${body}\n`)
      .write(".agents/rules/foo.md", `---\ntrigger: glob\nglobs: "src/**"\n---\r\n\r\n${body}\r\n`)

    const claudeDir = stateDir()
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: claudeDir })).toBe("")
    expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: claudeDir })).toBe("")

    r.write("src/other.cs", "x\n")
    const bashOut = claudePostRead(bash(r, "cat src/service.cs src/other.cs"), { stateDir: stateDir() })
    // A shell read of several files tells the rule compact: one path and title for the two mirrors.
    expect(bashOut.match(/rules\/foo\.md: Shared Rule/g)).toHaveLength(1)
    expect(bashOut).not.toContain("Never bypass the boundary.")

    const agyDir = stateDir()
    const opts: AgyAdapterOptions = { stateDir: agyDir, bundle: BUNDLE_PATH, platform: "darwin" }
    handleAgy(
      "post-read",
      {
        conversationId: "conv-mirror",
        workspacePaths: [r.root],
        toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
      },
      opts,
    )
    const agyText = injectedText(handleAgy("pre-invocation", { conversationId: "conv-mirror" }, opts)) ?? ""
    expect(agyText).toContain("Never bypass the boundary.")
    expect(agyText.match(/Never bypass the boundary\./g)).toHaveLength(1)
  })
})

describe("shell.ts edge cases", () => {
  it("excludes node <bundle>/chochin.mjs invocations from filesIn() (no self-briefing)", () => {
    const r = repo().write("plugins/chochin/lib/chochin.mjs", "console.log('bundle')\n")
    const absBundle = join(r.root, "plugins/chochin/lib/chochin.mjs")
    expect(filesIn(`node "${absBundle}" search hooks`, r.root)).toEqual([])
    expect(filesIn(`node '${absBundle}' show my-record`, r.root)).toEqual([])
    expect(filesIn(`node plugins/chochin/lib/chochin.mjs list`, r.root)).toEqual([])
    expect(filesIn(`node "${BUNDLE_PATH}" search hooks`, r.root)).toEqual([])
  })

  it("handles quoted and escaped paths with spaces", () => {
    const r = repo().write("src/my file.ts", "export const x = 1\n")
    const expected = [join(r.root, "src/my file.ts")]
    expect(filesIn('cat "src/my file.ts"', r.root)).toEqual(expected)
    expect(filesIn("cat 'src/my file.ts'", r.root)).toEqual(expected)
    expect(filesIn("cat src/my\\ file.ts", r.root)).toEqual(expected)
  })

  it("scopes cd inside subshells without leaking to subsequent commands", () => {
    const r = repo().write("other/a.ts", "a\n").write("b.ts", "b\n")
    expect(filesIn("(cd other && cat a.ts) && cat b.ts", r.root)).toEqual([
      join(r.root, "other/a.ts"),
      join(r.root, "b.ts"),
    ])
  })

  it("extracts slugs from npx chochin and Windows backslash invocations without self-briefing", () => {
    const r = repo()
    expect(slugsInChochinCommands("npx chochin show foo", r.root).get(r.root)).toEqual(["foo"])
    expect(slugsInChochinCommands("npx --yes chochin show foo bar", r.root).get(r.root)).toEqual(["foo", "bar"])
    expect(slugsInChochinCommands("node tools\\chochin.mjs show foo", r.root).get(r.root)).toEqual(["foo"])
    expect(
      slugsInChochinCommands('node.exe "C:\\Users\\v\\plugins\\chochin\\lib\\chochin.mjs" show bar', r.root).get(r.root),
    ).toEqual(["bar"])
    expect(isChochinExecutable("C:\\Users\\v\\chochin.cmd")).toBe(true)
    expect(isChochinExecutable("tools\\chochin.mjs")).toBe(true)
    expect(isChochinExecutable("src\\other.mjs")).toBe(false)
  })

  it("does not treat search terms, subcommand names, or flag values as known slugs", () => {
    const r = repo()
    expect(slugsInChochinCommands("chochin search my-record other-term", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin list --status accepted", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin lint", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin show", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin set my-slug --scope src/a.ts --exemplar src/a.ts", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin refs my-slug", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin supersede old-slug my-slug", r.root).size).toBe(0)
    expect(slugsInChochinCommands("chochin new my-slug --supersedes old-slug", r.root).get(r.root)).toEqual(["my-slug"])
    const parsed = parseShellCommand("chochin search foo && cat src/service.cs", r.root)
    expect(parsed.knownSlugsByRoot.size).toBe(0)
    expect(parsed.files).toEqual([join(r.root, "src/service.cs")])
  })

  it("skips heredoc bodies so paths mentioned inside heredocs are not treated as read files", () => {
    const r = repo()
    const cmd = "cat <<'EOF'\nsrc/service.cs\nEOF\n"
    expect(filesIn(cmd, r.root)).toEqual([])
  })

  it("ignores # shell comments while keeping subsequent lines and mid-word # intact", () => {
    const r = repo().write("src/a.ts", "export const a = 1\n")
    expect(filesIn("cat src/a.ts # see src/service.cs", r.root)).toEqual([join(r.root, "src/a.ts")])
    expect(filesIn("# see src/service.cs\ncat src/a.ts", r.root)).toEqual([join(r.root, "src/a.ts")])
    expect(filesIn("echo foo#src/service.cs", r.root)).toEqual([])
  })
})

describe("unborn HEAD and agy Stop loop-breaker recovery", () => {
  it("flags long comments in an unborn-HEAD git repo on Stop", () => {
    const root = mkdtempSync(join(tmpdir(), "chochin-unborn-"))
    cleanups.push(() => rmSync(root, { recursive: true, force: true }))
    execFileSync("git", ["init", "-q"], { cwd: root })
    writeFileSync(join(root, ".chochin.yaml"), "comments:\n")
    mkdirSync(join(root, "docs/chochin"), { recursive: true })
    writeFileSync(join(root, "docs/chochin/tags.yaml"), "")
    mkdirSync(join(root, "src"), { recursive: true })
    writeFileSync(join(root, "src/a.ts"), "// one\n// two\n// three\nx()\n")

    const dir = stateDir()
    engine(dir).onPreEdit(
      { scope: { agentKey: "u1", sessionKey: "u1" }, files: [join(root, "src/a.ts")], cwd: root },
      agyContext(),
    )
    const res = engine(dir).onStop(
      { scope: { agentKey: "u1", sessionKey: "u1" }, workspaceDirs: [root] },
      agyContext(),
    )
    expect(res.block).toBe(true)
    expect(res.reason).toContain("src/a.ts:1")
  })

  it("clears agy lastStopBlock after a new edit so repeated prompts are not permanently suppressed", () => {
    const r = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
    const dir = stateDir()
    const payload: AgyHookInput = {
      conversationId: "agy-repeat",
      workspacePaths: [r.root],
      terminationReason: "NO_TOOL_CALL",
      lastUserInput: "fix lint",
    }

    const first = JSON.parse(handleAgy("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH })) as AgyDecisionOutput
    expect(first.decision).toBe("continue")

    const immediateRepeat = JSON.parse(
      handleAgy("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH }),
    ) as AgyDecisionOutput
    expect(immediateRepeat.decision).toBe("allow")

    handleAgy(
      "pre-edit",
      {
        conversationId: "agy-repeat",
        workspacePaths: [r.root],
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
      },
      { stateDir: dir, bundle: BUNDLE_PATH },
    )

    const afterEdit = JSON.parse(handleAgy("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH })) as AgyDecisionOutput
    expect(afterEdit.decision).toBe("continue")
  })
})

describe("FileSessionStore resilience", () => {
  const sessionPath = (store: FileSessionStore, scopeKey: string): string => {
    const file = store.sessionFilePath(scopeKey)
    if (!file) throw new Error(`expected state directory for ${scopeKey}`)
    return file
  }

  it("resets cleanly to empty state when the session JSON file is corrupt", () => {
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const key = "corrupt-agent"
    writeFileSync(sessionPath(store, key), "{ this is not valid json!!!")

    expect(store.read(key)).toEqual({ shown: [], flagged: [], roots: [], pending: [] })

    store.update(key, (state) => {
      expect(state).toEqual({ shown: [], flagged: [], roots: [], pending: [] })
      state.shown.push("repo\0adr-a")
    })

    expect(store.read(key).shown).toEqual(["repo\0adr-a"])
  })

  it("recovers safely from a stale lock directory (mtime > 5s)", () => {
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const key = "stale-lock-agent"
    const lockDir = `${sessionPath(store, key)}.lock`
    mkdirSync(lockDir)
    const tenSecondsAgo = new Date(Date.now() - 10_000)
    utimesSync(lockDir, tenSecondsAgo, tenSecondsAgo)

    const result = store.update(key, (state) => {
      state.shown.push("repo\0recovered")
      return "ok"
    })

    expect(result).toBe("ok")
    expect(existsSync(lockDir)).toBe(false)
    expect(store.read(key).shown).toEqual(["repo\0recovered"])
  })

  it("rejects a non-directory stateDir so hooks fail open cleanly", () => {
    const fileAsDir = join(stateDir(), "not-a-dir")
    writeFileSync(fileAsDir, "oops")
    const store = new FileSessionStore(fileAsDir)
    expect(() => store.read("s1")).toThrow(/not a directory/)
    expect(() => store.update("s1", () => {})).toThrow(/not a directory/)
  })

  it.skipIf(process.platform === "win32")("rejects symlink and group/world-writable state directories on POSIX", () => {
    const parent = stateDir()
    const realTarget = join(parent, "real-target")
    mkdirSync(realTarget, { mode: 0o700 })
    const linkDir = join(parent, "link-state")
    symlinkSync(realTarget, linkDir)

    const linkStore = new FileSessionStore(linkDir)
    expect(() => linkStore.read("s1")).toThrow(/unsafe state directory/)
    expect(() => linkStore.update("s1", () => {})).toThrow(/unsafe state directory/)

    const worldWritable = join(parent, "world-writable")
    mkdirSync(worldWritable, { mode: 0o700 })
    chmodSync(worldWritable, 0o777)
    const worldStore = new FileSessionStore(worldWritable)
    expect(() => worldStore.read("s1")).toThrow(/unsafe state directory/)
    expect(() => worldStore.update("s1", () => {})).toThrow(/unsafe state directory/)

    const groupWritable = join(parent, "group-writable")
    mkdirSync(groupWritable, { mode: 0o700 })
    chmodSync(groupWritable, 0o722)
    const groupStore = new FileSessionStore(groupWritable)
    expect(() => groupStore.read("s1")).toThrow(/unsafe state directory/)
    expect(() => groupStore.update("s1", () => {})).toThrow(/unsafe state directory/)
  })

  it("order-independent stopSig prevents duplicate Stop blocks when workspaceDirs ordering changes", () => {
    const a = repo().write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    const b = repo().write("docs/chochin/adr/b.md", record({ scope: ["nowhere/**"] }))
    const dir = stateDir()
    const opts: AgyAdapterOptions = { stateDir: dir, bundle: BUNDLE_PATH }
    const first = JSON.parse(
      handleAgy(
        "stop",
        {
          conversationId: "s-order",
          workspacePaths: [a.root, b.root],
          terminationReason: "NO_TOOL_CALL",
          lastUserInput: "same turn",
        },
        opts,
      ),
    ) as AgyDecisionOutput
    expect(first.decision).toBe("continue")

    const secondReversed = JSON.parse(
      handleAgy(
        "stop",
        {
          conversationId: "s-order",
          workspacePaths: [b.root, a.root],
          terminationReason: "NO_TOOL_CALL",
          lastUserInput: "same turn",
        },
        opts,
      ),
    ) as AgyDecisionOutput
    expect(secondReversed).toEqual({ decision: "allow" })
  })

  it("short-circuits onPreInvocation with empty pending without creating a session file or acquiring a lock", () => {
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const eng = createDefaultHookEngine(store)

    expect(eng.onPreInvocation({ scope: { agentKey: "empty-conv", sessionKey: "empty-conv" } }, agyContext())).toBeNull()
    expect(readdirSync(dir)).toEqual([])

    const lockedKey = "locked-empty-conv"
    mkdirSync(`${sessionPath(store, lockedKey)}.lock`)
    expect(eng.onPreInvocation({ scope: { agentKey: lockedKey, sessionKey: lockedKey } }, agyContext())).toBeNull()
  })

  it("isolates a broken .chochin.yaml in one repo during multi-repo onPostRead", () => {
    const brokenRepo = repo()
      .write(".chochin.yaml", "comments:\n  rule: missing.md\n")
      .write("src/a.ts", "export const a = 1\n")
    const healthyRepo = repo()
      .write("docs/chochin/adr/b.md", record({ title: "Healthy B", scope: ["src/**"] }))
      .write("src/b.ts", "export const b = 2\n")

    const out = engine(stateDir()).onPostRead(
      {
        scope: { agentKey: "multi-err", sessionKey: "multi-err" },
        files: [join(brokenRepo.root, "src/a.ts"), join(healthyRepo.root, "src/b.ts")],
      },
      claudeContext(),
    )
    expect(out).toContain("b  [accepted]  Healthy B")
  })

  it("isolates a broken repo or throwing StopCheck during multi-repo onStop", () => {
    const brokenGitRepo = repo().write("docs/chochin/adr/a.md", record({ scope: ["nowhere/**"] }))
    const dirtyRepo = repo().write("docs/chochin/adr/b.md", record({ scope: ["nowhere/**"] }))
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    store.update("multi-stop", (state) => {
      state.roots.push(brokenGitRepo.root, dirtyRepo.root)
    })
    rmSync(join(brokenGitRepo.root, ".git"), { recursive: true, force: true })

    class ThrowingCheck implements StopCheck {
      readonly id = "throws"
      prepare(): PreparedStopCheck | null {
        throw new Error("check boom")
      }
    }

    const customEngine = new HookEngine(store, [], [new ThrowingCheck(), new LintStopCheck()])
    const decision = customEngine.onStop(
      { scope: { agentKey: "multi-stop", sessionKey: "multi-stop" }, workspaceDirs: [dirtyRepo.root] },
      claudeContext(),
    )
    expect(decision.block).toBe(true)
    expect(decision.reason).toContain("docs/chochin/adr/b.md: scope glob matches no file: nowhere/**")
  })

  it("handles non-string optional hook fields safely in Claude and agy adapters", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
    const dir = stateDir()

    expect(claudeScope({ session_id: 42 as unknown as string, agent_id: 7 as unknown as string })).toEqual({
      agentKey: null,
      sessionKey: null,
    })
    expect(agyScope({ conversationId: 99 as unknown as string })).toEqual({
      agentKey: null,
      sessionKey: null,
      parentSessionKey: null,
    })

    const claude = new ClaudeAdapter({ stateDir: dir, platform: "linux" })
    expect(
      claude.handle("post-read", {
        session_id: 42 as unknown as string,
        cwd: 123 as unknown as string,
        tool_name: 456 as unknown as string,
        tool_input: { file_path: join(r.root, "src/service.cs") },
      }),
    ).toContain("a  [accepted]")
    expect(
      claude.handle("pre-edit", {
        session_id: 42 as unknown as string,
        cwd: 123 as unknown as string,
        tool_input: { file_path: 999 as unknown as string },
      }),
    ).toBe("")

    const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
    const startOut = agy.handle("session-start", {
      conversationId: 99 as unknown as string,
      workspacePaths: [123 as unknown as string, r.root],
      cwd: 456 as unknown as string,
    })
    expect(injectedText(startOut)).toContain("records in docs/chochin/adr/")
    const stopOut = JSON.parse(
      agy.handle("stop", {
        conversationId: 99 as unknown as string,
        workspacePaths: [r.root],
        terminationReason: 123 as unknown as string,
        lastUserInput: 456 as unknown as string,
      }),
    ) as AgyDecisionOutput
    expect(stopOut).toEqual({ decision: "allow" })
  })

  it("BaseHarnessAdapter.runFromStdin fails open on non-object JSON, throwing beforeStdin, and lock timeout", () => {
    class TestAdapter extends BaseHarnessAdapter<Record<string, unknown>> {
      readonly name = "agy" as const
      readonly context: HarnessContext = agyContext()
      stdin = "{}"
      throwBefore = false
      onHandle: (event: HookEvent, input: Record<string, unknown>) => string = () => '{"ok":true}'

      protected override beforeStdin(): void {
        if (this.throwBefore) throw new Error("beforeStdin boom")
      }

      protected override readStdin(): string {
        return this.stdin
      }

      handle(event: HookEvent, input: Record<string, unknown>): string {
        return this.onHandle(event, input)
      }

      noop(event: HookEvent): string {
        return event === "pre-edit" || event === "stop" ? '{"decision":"allow"}' : "{}"
      }
    }

    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const adapter = new TestAdapter(createDefaultHookEngine(store))
    const chunks: string[] = []
    const writeSpy = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: string) => {
      chunks.push(chunk)
      return true
    }) as typeof process.stdout.write)

    try {
      adapter.throwBefore = true
      adapter.stdin = "{}"
      adapter.runFromStdin("post-read")
      expect(chunks.splice(0)).toEqual(['{"ok":true}'])

      adapter.throwBefore = false
      for (const bad of ["null", "123", '"x"', "[]"]) {
        adapter.stdin = bad
        adapter.runFromStdin("pre-edit")
        expect(chunks.splice(0)).toEqual(['{"decision":"allow"}'])
      }

      const lockedKey = "unit-locked"
      mkdirSync(`${sessionPath(store, lockedKey)}.lock`)
      adapter.stdin = "{}"
      adapter.onHandle = () => {
        store.update(lockedKey, (s) => {
          s.shown.push("x")
        })
        return '{"ok":true}'
      }
      adapter.runFromStdin("pre-edit")
      expect(chunks.splice(0)).toEqual(['{"decision":"allow"}'])
    } finally {
      writeSpy.mockRestore()
    }
  })
})

describe("HookEngine plug-and-play extensibility", () => {
  class CustomBriefingSource implements BriefingSource {
    readonly id = "custom-notice"
    readonly appliesOn: readonly BriefingMode[] = ["read", "edit"]

    collect(input: BriefingInput): BriefingContribution {
      const items: PendingItem[] = []
      for (const file of input.files) {
        const key = seen(input.root, `custom:${file}`)
        if (input.shown.has(key)) continue
        items.push({
          sourceId: this.id,
          keys: [key],
          data: { line: `[custom:${input.ctx.delivery}] notice for ${file}` },
        })
      }
      return { items, silentShownKeys: [] }
    }

    render(items: readonly PendingItem[], _ctx: HarnessContext, opts?: BriefingRenderOptions): string | null {
      const lines = items
        .map((i) => (typeof i.data.line === "string" ? i.data.line : null))
        .filter((line): line is string => line !== null)
      if (lines.length === 0) return null
      const header = opts?.mode === "edit" ? "Custom edit pause:" : "Custom read briefing:"
      return [header, ...lines].join("\n")
    }
  }

  class CustomStopCheck implements StopCheck {
    readonly id = "custom-guard"

    prepare({ root, where, flagged, ctx }: StopCheckInput): PreparedStopCheck | null {
      const key = seen(root, "custom-stop:todo-guard")
      if (flagged.has(key)) return null
      return {
        flagKeys: [key],
        format(claimedKeys: ReadonlySet<string>): string[] {
          if (!claimedKeys.has(key)) return []
          return [`[${ctx.delivery}] custom stop check triggered${where}`]
        },
      }
    }
  }

  it("composes AdrBriefingSource and a custom BriefingSource across inline (Claude) and deferred (agy) adapters without collision", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A", scope: ["src/**"] }))
    const store = new FileSessionStore(stateDir())
    const customEngine = new HookEngine(store, [new AdrBriefingSource(), new CustomBriefingSource()], [])

    const claude = new ClaudeAdapter({ engine: customEngine })
    const firstRead = JSON.parse(claude.handle("post-read", read(r, "src/service.cs"))) as ClaudeHookOutput
    const claudeText = firstRead.hookSpecificOutput?.additionalContext ?? ""
    expect(claudeText).toContain("a  [accepted]  Decision A")
    expect(claudeText).toContain("Custom read briefing:\n[custom:inline] notice for src/service.cs")
    expect(claudeText.indexOf("a  [accepted]")).toBeLessThan(claudeText.indexOf("Custom read briefing:"))
    // Deduplicated on subsequent read and edit for the same agent
    expect(claude.handle("post-read", read(r, "src/service.cs"))).toBe("")
    // Not paused again; the first write gets the I2 reminder instead.
    const reminder = JSON.parse(claude.handle("pre-edit", edit(r, "src/service.cs"))) as ClaudeHookOutput
    expect(reminder.hookSpecificOutput?.permissionDecision).toBeUndefined()
    expect(reminder.hookSpecificOutput?.additionalContext).toBe(
      "src/service.cs: records in force: a (Decision A).",
    )

    const agy = new AgyAdapter({ engine: customEngine, bundle: BUNDLE_PATH })
    const conv = "custom-agy-conv"
    expect(
      agy.handle("post-read", {
        conversationId: conv,
        workspacePaths: [r.root],
        toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
      }),
    ).toBe("{}")
    const agyReadText = injectedText(agy.handle("pre-invocation", { conversationId: conv })) ?? ""
    expect(agyReadText).toContain("a  [accepted]  Decision A")
    expect(agyReadText).toContain("Custom read briefing:\n[custom:deferred] notice for src/service.cs")
    expect(agyReadText.indexOf("a  [accepted]")).toBeLessThan(agyReadText.indexOf("Custom read briefing:"))
    // Already shown after flush
    expect(agy.handle("pre-invocation", { conversationId: conv })).toBe("{}")

    // Edit-mode pause on a fresh conversation triggers both ADR and custom edit sections once
    const editConv = "custom-agy-edit"
    const paused = JSON.parse(
      agy.handle("pre-edit", {
        conversationId: editConv,
        workspacePaths: [r.root],
        toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
      }),
    ) as AgyDecisionOutput
    expect(paused.decision).toBe("deny")
    expect(paused.reason).toContain("a  [accepted]  Decision A")
    expect(paused.reason).toContain("Custom edit pause:\n[custom:deferred] notice for src/service.cs")
    expect(
      JSON.parse(
        agy.handle("pre-edit", {
          conversationId: editConv,
          workspacePaths: [r.root],
          toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
        }),
      ),
    ).toEqual({ decision: "allow" })
  })

  it("runs a custom StopCheck across Claude and agy adapters with atomic flagKeys deduplication", () => {
    const r = repo().write("src/dirty.ts", "export const dirty = true\n")
    const store = new FileSessionStore(stateDir())
    const customEngine = new HookEngine(store, [], [new CustomStopCheck()])

    const claude = new ClaudeAdapter({ engine: customEngine })
    const firstClaudeStop = JSON.parse(claude.handle("stop", { session_id: "s-custom", cwd: r.root })) as ClaudeHookOutput
    expect(firstClaudeStop).toEqual({ decision: "block", reason: "[inline] custom stop check triggered" })
    // Flagged once per session, so a second stop passes
    expect(claude.handle("stop", { session_id: "s-custom", cwd: r.root })).toBe("")

    const agy = new AgyAdapter({ engine: customEngine, bundle: BUNDLE_PATH })
    const firstAgyStop = JSON.parse(
      agy.handle("stop", { conversationId: "agy-custom", workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL" }),
    ) as AgyDecisionOutput
    expect(firstAgyStop).toEqual({ decision: "continue", reason: "[deferred] custom stop check triggered" })
    expect(
      JSON.parse(
        agy.handle("stop", {
          conversationId: "agy-custom",
          workspacePaths: [r.root],
          terminationReason: "NO_TOOL_CALL",
          lastUserInput: "next turn",
        }),
      ),
    ).toEqual({ decision: "allow" })
  })
})

describe("Group 2 hardening", () => {
  it("normalizes empty stopTurnKey to undefined in HookEngine.onStop", () => {
    const r = repo().write("src/dirty.ts", "export const dirty = true\n")
    const store = new FileSessionStore(stateDir())
    const alwaysBlock: StopCheck = {
      id: "always-block",
      prepare: (): PreparedStopCheck => ({ flagKeys: [], format: () => ["blocked"] }),
    }
    const engine = new HookEngine(store, [], [alwaysBlock])
    const decision = engine.onStop(
      {
        scope: { agentKey: "s-empty", sessionKey: "s-empty" },
        workspaceDirs: [r.root],
        alreadyContinuing: true,
        stopTurnKey: "",
      },
      agyContext({ bundle: BUNDLE_PATH }),
    )
    expect(decision).toEqual({ block: false, reason: "" })
  })

  it("agyScope sets parentSessionKey when rootConversationId differs from conversationId, and null otherwise", () => {
    expect(agyScope({ conversationId: "sub-1", rootConversationId: "root-1" })).toEqual({
      agentKey: "sub-1",
      sessionKey: "sub-1",
      parentSessionKey: "root-1",
    })
    expect(agyScope({ conversationId: "root-1", rootConversationId: "root-1" })).toEqual({
      agentKey: "root-1",
      sessionKey: "root-1",
      parentSessionKey: null,
    })
    expect(agyScope({ conversationId: "root-1" })).toEqual({
      agentKey: "root-1",
      sessionKey: "root-1",
      parentSessionKey: null,
    })
    expect(agyScope({ conversationId: "root-1", rootConversationId: "" })).toEqual({
      agentKey: "root-1",
      sessionKey: "root-1",
      parentSessionKey: null,
    })
  })

  it("propagates agy subagent written files to parent session across pre-edit, shell write, and heldForeground while keeping Stop checks scoped", () => {
    const LONG = "// one\n// two\n// three\nexport const x = 1\n"
    const r = repo()
      .write("docs/chochin/adr/a.md", record({ title: "Decision A", scope: ["src/**"] }))
      .write("src/sub-edit.ts", "export const a = 0\n")
      .write("src/sub-shell.ts", "export const b = 0\n")
      .write("src/sub-held.ts", "export const c = 0\n")
      .write("src/parent.ts", "export const p = 0\n")
      .commit()
    const dir = stateDir()
    const store = new FileSessionStore(dir)
    const agy = new AgyAdapter({ store, bundle: BUNDLE_PATH })
    const parent = { conversationId: "root-1", workspacePaths: [r.root], cwd: r.root }
    const sub = { conversationId: "sub-1", rootConversationId: "root-1", workspacePaths: [r.root], cwd: r.root }

    // Parent writes its own file with a long comment.
    JSON.parse(
      agy.handle("pre-edit", {
        ...parent,
        toolCall: { id: "pe-p", name: "edit_file", args: { Path: join(r.root, "src/parent.ts") } },
      }),
    )
    JSON.parse(
      agy.handle("pre-edit", {
        ...parent,
        toolCall: { id: "pe-p2", name: "edit_file", args: { Path: join(r.root, "src/parent.ts") } },
      }),
    )
    r.write("src/parent.ts", LONG)
    pastClockSlack()
    // Seed parent lastStopBlock to verify paused subagent edit does NOT clear it.
    store.update("root-1", (state) => {
      state.lastStopBlock = "parent-block-sig"
    })

    // Subagent pre-edit paused: must NOT propagate file or clear parent lastStopBlock.
    const paused = JSON.parse(
      agy.handle("pre-edit", {
        ...sub,
        toolCall: { id: "pe-1", name: "edit_file", args: { Path: join(r.root, "src/sub-edit.ts") } },
      }),
    ) as AgyDecisionOutput
    expect(paused.decision).toBe("deny")
    expect(store.read("root-1").lastStopBlock).toBe("parent-block-sig")
    expect(store.read("root-1").files?.[r.root] ?? []).not.toContain("src/sub-edit.ts")

    // Subagent pre-edit retry (allowed): DOES propagate file & clear parent lastStopBlock.
    const allowed = JSON.parse(
      agy.handle("pre-edit", {
        ...sub,
        toolCall: { id: "pe-2", name: "edit_file", args: { Path: join(r.root, "src/sub-edit.ts") } },
      }),
    ) as AgyDecisionOutput
    expect(allowed.decision).toBe("allow")
    r.write("src/sub-edit.ts", LONG)
    expect(store.read("root-1").lastStopBlock).toBeUndefined()
    expect(store.read("root-1").files?.[r.root]).toContain("src/sub-edit.ts")

    // Subagent post-read shell write: propagates to parent & clears parent lastStopBlock.
    store.update("root-1", (state) => {
      state.lastStopBlock = "parent-block-sig-2"
    })
    pastClockSlack()
    agy.handle("pre-shell", {
      ...sub,
      toolCall: { id: "sh-1", name: "run_command", args: { CommandLine: "echo hi > src/sub-shell.ts" } },
    })
    r.write("src/sub-shell.ts", LONG)
    agy.handle("post-read", {
      ...sub,
      toolCall: { id: "sh-1", name: "run_command", args: { CommandLine: "echo hi > src/sub-shell.ts" } },
      result: "Command exited with code 0.\n",
    })
    expect(store.read("root-1").lastStopBlock).toBeUndefined()
    expect(store.read("root-1").files?.[r.root]).toContain("src/sub-shell.ts")

    // Subagent heldForeground cut-off call: propagates to parent on subagent Stop.
    store.update("root-1", (state) => {
      state.lastStopBlock = "parent-block-sig-3"
    })
    pastClockSlack()
    agy.handle("pre-shell", {
      ...sub,
      toolCall: { id: "sh-2", name: "run_command", args: { CommandLine: "echo hi > src/sub-held.ts" } },
    })
    r.write("src/sub-held.ts", LONG)

    // Subagent Stop checks ONLY subagent's own files (not parent.ts), while propagating sub-held.ts to parent.
    const subStop = JSON.parse(
      agy.handle("stop", { ...sub, terminationReason: "NO_TOOL_CALL", fullyIdle: true, lastUserInput: "t1" }),
    ) as AgyDecisionOutput
    expect(subStop.decision).toBe("continue")
    expect(subStop.reason).toContain("src/sub-edit.ts:1")
    expect(subStop.reason).toContain("src/sub-shell.ts:1")
    expect(subStop.reason).toContain("src/sub-held.ts:1")
    expect(subStop.reason).not.toContain("src/parent.ts:1")
    expect(store.read("root-1").lastStopBlock).toBeUndefined()
    expect(store.read("root-1").files?.[r.root]).toContain("src/sub-held.ts")

    // Parent Stop checks its own file AND the propagated subagent files.
    const parentStop = JSON.parse(
      agy.handle("stop", { ...parent, terminationReason: "NO_TOOL_CALL", fullyIdle: true, lastUserInput: "t1" }),
    ) as AgyDecisionOutput
    expect(parentStop.decision).toBe("continue")
    expect(parentStop.reason).toContain("src/parent.ts:1")
    expect(parentStop.reason).toContain("src/sub-edit.ts:1")
    expect(parentStop.reason).toContain("src/sub-shell.ts:1")
    expect(parentStop.reason).toContain("src/sub-held.ts:1")
  })
})
