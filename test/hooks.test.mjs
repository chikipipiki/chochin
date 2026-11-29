// @ts-check
import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"
import { agyContext, handleAgyEvent, quotePath } from "../src/hooks/adapters/agy.mjs"
import { claudeContext, claudeScope, defineCommand, handleClaudeEvent } from "../src/hooks/adapters/claude.mjs"
import { onPostRead, onPreEdit, onSessionStart, onStop } from "../src/hooks/lifecycle.mjs"
import { matchScopedRules, splitGlobs } from "../src/hooks/rules.mjs"
import { isChochinExecutable, parseShellCommand } from "../src/hooks/shell.mjs"
import { readSession, withSession } from "../src/hooks/state.mjs"
import { locateRepos } from "../src/hooks/workspace.mjs"
import { makeRepo, record } from "./fixture.mjs"

/** @param {string} cmd @param {string} cwd @param {{ findRoot?: (dir: string) => string | null }} [opts] */
const filesIn = (cmd, cwd, opts) => parseShellCommand(cmd, cwd, opts).files
/** @param {string} cmd @param {string} cwd @param {{ findRoot?: (dir: string) => string | null }} [opts] */
const slugsInChochinCommands = (cmd, cwd, opts) => parseShellCommand(cmd, cwd, opts).knownSlugsByRoot

const CLI = fileURLToPath(new URL("../src/cli/index.mjs", import.meta.url))
const PLUGIN_DIR = fileURLToPath(new URL("../plugins/chochin", import.meta.url))
const BUNDLE_PATH = join(PLUGIN_DIR, "lib/chochin.mjs")

/** @type {(() => void)[]} */
const cleanups = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo() {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function stateDir() {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** @param {string} name @param {string} stdin @param {string[]} [extraArgs] */
function runHook(name, stdin, extraArgs = []) {
  return execFileSync("node", [CLI, "hook", name, ...extraArgs], { input: stdin, encoding: "utf8" })
}

/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
function claudePreEdit(input, opts = {}) {
  const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  if (!file) return ""
  const { deny, reason } = onPreEdit({ scope: claudeScope(input), files: [file], cwd: input.cwd }, claudeContext(opts))
  return deny ? reason : ""
}

/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
function claudePostRead(input, opts = {}) {
  const isBash = input.tool_name === "Bash"
  return (
    onPostRead(
      {
        scope: claudeScope(input),
        files: isBash ? [] : [input.tool_input?.file_path ?? ""].filter(Boolean),
        shellCommand: isBash ? (input.tool_input?.command ?? "") : undefined,
        cwd: input.cwd,
      },
      claudeContext(opts),
    ) ?? ""
  )
}

/** @param {import("../src/hooks/adapters/claude.mjs").ClaudeHookInput} input @param {{ stateDir?: string }} [opts] */
function claudeStop(input, opts = {}) {
  return onStop(
    {
      scope: claudeScope(input),
      workspaceDirs: input.cwd ? [input.cwd] : [],
      alreadyContinuing: Boolean(input.stop_hook_active),
    },
    claudeContext(opts),
  )
}

/** @param {ReturnType<typeof makeRepo>} r @param {string} file @param {string} [session] */
const edit = (r, file, session = "s1") => ({ session_id: session, cwd: r.root, tool_input: { file_path: join(r.root, file) } })

/** @param {ReturnType<typeof makeRepo>} r @param {string} file @param {string} [agent] */
const read = (r, file, agent) => ({
  session_id: "s1",
  agent_id: agent,
  cwd: r.root,
  tool_name: "Read",
  tool_input: { file_path: join(r.root, file) },
})

/** @param {ReturnType<typeof makeRepo>} r @param {string} command */
const bash = (r, command) => ({ session_id: "s1", cwd: r.root, tool_name: "Bash", tool_input: { command } })

/** @param {string} raw */
const injectedText = (raw) => {
  const parsed = JSON.parse(raw)
  return parsed.injectSteps?.[0]?.systemMessage?.systemMessage ?? null
}

describe("pre-edit hook (claude)", () => {
  it("lists a record whose scope covers the file, with file path, reason, and follow rule", () => {
    const r = repo().write("docs/chochin/adr/by-scope.md", record({ title: "By scope", scope: ["src/**/*.cs"] }))
    const context = claudePreEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })
    expect(context.split("\n")).toEqual([
      "Edit paused once: read the records that apply to src/service.cs (full record: read the file path shown or run `chochin show <slug>`), then send the edit again, changed if it needs to be. These won't pause an edit again this session (`chochin for <path>` lists them).",
      "  by-scope  [accepted]  By scope — Do the thing.  (docs/chochin/adr/by-scope.md; scope src/**/*.cs)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintaining-decisions skill).",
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
    expect(claudePreEdit({ ...edit(r, "src/service.cs"), cwd: other.root }, { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("matches a file that doesn't exist yet against scopes", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePreEdit(edit(r, "src/new/thing.cs"), { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("handles NotebookEdit via notebook_path in addition to Edit/Write/MultiEdit", () => {
    const r = repo().write("docs/chochin/adr/nb.md", record({ scope: ["notebooks/**"] }))
    const raw = handleClaudeEvent(
      "pre-edit",
      {
        session_id: "s1",
        cwd: r.root,
        tool_name: "NotebookEdit",
        tool_input: { notebook_path: join(r.root, "notebooks/demo.ipynb") },
      },
      { stateDir: stateDir() },
    )
    const out = JSON.parse(raw)
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PreToolUse", permissionDecision: "deny" })
    expect(out.hookSpecificOutput.permissionDecisionReason).toContain("nb  [accepted]")
    expect(out.hookSpecificOutput.permissionDecisionReason).toContain("docs/chochin/adr/nb.md")
  })

  it.each([
    ["no record applies", (/** @type {ReturnType<typeof makeRepo>} */ r) => edit(r, "README.md")],
    ["the file is in no repo", (/** @type {ReturnType<typeof makeRepo>} */ r) => ({ ...edit(r, "x"), tool_input: { file_path: "/etc/hosts" } })],
    ["there's no file path", (/** @type {ReturnType<typeof makeRepo>} */ r) => ({ session_id: "s1", cwd: r.root, tool_input: {} })],
  ])("prints nothing when %s", (_, input) => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    expect(claudePreEdit(input(r), { stateDir: stateDir() })).toBe("")
  })

  it("emits a PreToolUse deny with the records as the reason", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const out = JSON.parse(runHook("pre-edit", JSON.stringify(edit(r, "src/service.cs", `t-${Date.now()}`))))
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PreToolUse", permissionDecision: "deny" })
    expect(out.hookSpecificOutput.permissionDecisionReason).toContain("a  [accepted]")
  })

  it.each(["not json", JSON.stringify({ cwd: "/nonexistent", tool_input: { file_path: "/nonexistent/x" } })])(
    "fails open on bad input %#",
    (stdin) => {
      expect(runHook("pre-edit", stdin)).toBe("")
    },
  )
})

describe("post-read hook (claude)", () => {
  it("briefs on the records for a file read with Read, including repo-relative ADR file path", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "A" }))
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: stateDir() }).split("\n")).toEqual([
      "Records that apply to what you just read (each is told once; full record: read the file path shown or run `chochin show <slug>`; `chochin for <path>` lists them again):",
      "  a  [accepted]  A — Do the thing.  (docs/chochin/adr/a.md; scope src/**)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintaining-decisions skill).",
    ])
  })

  it.each([
    "cat src/service.cs",
    "sed -n '1,40p' src/service.cs | head",
    "git mv src/service.cs src/moved.cs",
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
    // Parent agent
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(claudePostRead(read(r, "src/other.cs"), { stateDir: dir })).toBe("")
    // 3 distinct subagents (grunts) in the same session_id each receive the ADR once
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

  it.each([
    ["reading the record", (/** @type {ReturnType<typeof makeRepo>} */ r) => read(r, "docs/chochin/adr/a.md")],
    ["running chochin on it", (/** @type {ReturnType<typeof makeRepo>} */ r) => bash(r, "chochin set a --scope 'src/**'")],
    ["running the vendored build on it", (/** @type {ReturnType<typeof makeRepo>} */ r) => bash(r, "node tools/chochin.mjs refs a")],
  ])("treats a record as known after %s", (_, known) => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const dir = stateDir()
    expect(claudePostRead(known(r), { stateDir: dir })).toBe("")
    expect(claudePreEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
  })

  it("emits PostToolUse additionalContext", () => {
    const r = repo().write("docs/chochin/adr/a.md", record())
    const input = { ...read(r, "src/service.cs"), session_id: `t-${Date.now()}` }
    const out = JSON.parse(runHook("post-read", JSON.stringify(input)))
    expect(out.hookSpecificOutput).toMatchObject({ hookEventName: "PostToolUse" })
    expect(out.hookSpecificOutput.additionalContext).toContain("a  [accepted]")
  })

  it("fails open on bad input", () => {
    expect(runHook("post-read", "not json")).toBe("")
  })

  describe("path-scoped rules", () => {
    const RULE = '---\npaths:\n  - "src/**"\n---\n\n# Src rule\n\nDo X.\n'
    /** @param {ReturnType<typeof makeRepo>} r */
    const withRules = (r) =>
      r
        .write(".claude/rules/area/src.md", RULE)
        .write(".claude/rules/area/web.md", '---\npaths: ["web/**"]\n---\n\n# Web rule\n')
        .write(".claude/rules/global.md", "# Global rule\n")

    it("adds the rules a Bash read's files match, each once, and again after a compaction", () => {
      const r = withRules(repo())
      const dir = stateDir()
      expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: dir }).split("\n")).toEqual([
        "Rules that apply to what you just read (each is told once):",
        "--- .claude/rules/area/src.md",
        "# Src rule",
        "",
        "Do X.",
      ])
      expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toBe("")
      handleClaudeEvent("session-start", { session_id: "s1", cwd: r.root, source: "compact" }, { stateDir: dir })
      expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toContain("# Src rule")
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
      const out = claudePostRead({ ...bash(r, `cd ${r.root} && cat src/service.cs`), cwd: other.root }, { stateDir: stateDir() })
      expect(out.indexOf("a  [accepted]")).toBeLessThan(out.indexOf("# Src rule"))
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
    /** @param {ReturnType<typeof makeRepo>} r */
    const input = (r) => ({ session_id: "s1", cwd: r.root })

    it("blocks on a long comment in the changes, pointing at flow 7", () => {
      const r = repo().write("src/a.ts", LONG)
      const { block, reason } = claudeStop(input(r), { stateDir: stateDir() })
      expect(block).toBe(true)
      expect(reason.split("\n")).toEqual([
        "1 comment(s) longer than 2 lines in or near your changes. Classify each one by the comment rule in RULES.md before finishing (chochin:maintaining-decisions flow 7, Long comment):",
        "  src/a.ts:1  // one",
      ])
    })

    it("flags a WHY: block too, so the tag can't switch the check off", () => {
      const r = repo().write("src/a.ts", "// WHY: one\n// two\n// three\n")
      expect(claudeStop(input(r), { stateDir: stateDir() }).block).toBe(true)
    })

    /** @param {number} gap lines between the comment's last line and the changed line */
    const changedAfter = (gap, comment = LONG) => {
      const filler = "x()\n".repeat(gap - 1)
      const r = repo().write("src/a.ts", `${comment}${filler}x()\n`).commit()
      return r.write("src/a.ts", `${comment}${filler}y()\n`)
    }

    it("flags an untouched long comment within 13 lines of a change", () => {
      const { block, reason } = claudeStop(input(changedAfter(13)), { stateDir: stateDir() })
      expect(block).toBe(true)
      expect(reason).toContain("src/a.ts:1  // one")
    })

    it("ignores long comments further than 13 lines from the changes", () => {
      expect(claudeStop(input(changedAfter(14)), { stateDir: stateDir() }).block).toBe(false)
    })

    it("skips an untouched WHY: block near a change, since it's already classified", () => {
      const r = changedAfter(1, "// WHY: one\n// two\n// three\n")
      expect(claudeStop(input(r), { stateDir: stateDir() }).block).toBe(false)
    })

    it("flags a block once per session, and again once it's edited", () => {
      const r = repo().write("src/a.ts", LONG)
      const dir = stateDir()
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(true)
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(false)
      r.write("src/a.ts", "// one\n// two\n// three, edited\n")
      expect(claudeStop(input(r), { stateDir: dir }).block).toBe(true)
    })

    it("lists lint errors first, then the comments, in one reason", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken).write("src/a.ts", LONG)
      const { reason } = claudeStop(input(r), { stateDir: stateDir() })
      expect(reason.indexOf("scope glob matches no file")).toBeLessThan(reason.indexOf("src/a.ts:1"))
    })

    it("lets the turn end once it has already blocked", () => {
      const r = repo().write("src/a.ts", LONG)
      expect(claudeStop({ ...input(r), stop_hook_active: true }, { stateDir: stateDir() }).block).toBe(false)
    })
  })

  it("emits a block decision with the reason", () => {
    const r = repo().write("docs/chochin/adr/a.md", broken)
    const out = JSON.parse(runHook("stop", JSON.stringify({ cwd: r.root })))
    expect(out.decision).toBe("block")
    expect(out.reason).toContain("scope glob matches no file")
  })

  it("fails open on bad input", () => {
    expect(runHook("stop", "not json")).toBe("")
  })
})

describe("hook command", () => {
  it("fails with the known names on an unknown hook", () => {
    expect(() => runHook("nope", "{}")).toThrow(
      /Unknown hook "nope"; expected one of: session-start, pre-edit, post-read, pre-invocation, stop/,
    )
  })
})

describe("session-start hook (claude)", () => {
  /** @param {string} dir */
  const sessionText = (dir) =>
    onSessionStart({ scope: { agentKey: null, sessionKey: null }, workspaceDirs: [dir] }, claudeContext())

  it("is silent outside any ADR repo", () => {
    expect(runHook("session-start", "{}")).toBe("")
    expect(sessionText(stateDir())).toBeNull()
  })

  it("inside an ADR repo, says where the records are without a noisy undecided count", () => {
    const r = repo().write("decisions/q.md", record({ status: "undecided" })).write(".chochin.yaml", "records: decisions\n")
    const line = sessionText(join(r.root, "src")) ?? ""
    expect(line).toContain("records in decisions/ (chochin)")
    expect(line).toContain("run `chochin search <what it does>`")
    expect(line).toContain("Undecided records are open questions (`chochin list --status undecided`)")
    expect(line).not.toMatch(/open question\(s\)|\(1 now:/)
  })

  it("ends with the read commands as `chochin help` describes them, so a new command needs no doc edit", () => {
    const line = sessionText(repo().root) ?? ""
    const help = line.slice(line.indexOf("Commands that read the records (`chochin help` lists every command):"))
    for (const command of ["list [--tag t]", "search <text>", "for <path>...", "for --diff <ref>", "show <slug>...", "refs <slug>"]) {
      expect(help).toContain(`  chochin ${command}`)
    }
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
    expect(line).toContain("run `chochin search <what it does>`")
    expect(line.split("\n").slice(2, 4)).toEqual([
      "The repos below it keep their own records, for their own files (chochin):",
      "  web: records in docs/chochin/adr/",
    ])
    expect(line).toContain("chochin -C <repo> search")
  })

  it("emits SessionStart additionalContext", () => {
    const r = repo()
    const out = JSON.parse(runHook("session-start", JSON.stringify({ cwd: r.root, source: "startup" })))
    expect(out.hookSpecificOutput.hookEventName).toBe("SessionStart")
    expect(out.hookSpecificOutput.additionalContext).toContain("records in docs/chochin/adr/")
  })

  describe("the chochin command", () => {
    const envFile = () => join(stateDir(), "env.sh")

    it("is defined in the env file as a function running the plugin's Node bundle, once", () => {
      const file = envFile()
      writeFileSync(file, "export OTHER=1\n")
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file })
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file })
      expect(readFileSync(file, "utf8")).toBe(`export OTHER=1\nchochin() { node '/p/it'\\''s/lib/chochin.mjs' "$@"; }\n`)
    })

    it("names a Windows plugin root with forward slashes", () => {
      const file = envFile()
      defineCommand({ CLAUDE_PLUGIN_ROOT: "C:\\Users\\v\\chochin", CLAUDE_ENV_FILE: file })
      expect(readFileSync(file, "utf8")).toBe(`chochin() { node 'C:/Users/v/chochin/lib/chochin.mjs' "$@"; }\n`)
    })

    it("is not defined outside a plugin hook", () => {
      const file = envFile()
      defineCommand({ CLAUDE_ENV_FILE: file })
      defineCommand({ CLAUDE_PLUGIN_ROOT: PLUGIN_DIR })
      expect(existsSync(file)).toBe(false)
    })

    it.skipIf(process.platform === "win32")("runs the bundle in a shell that sources the env file", () => {
      const file = envFile()
      execFileSync("node", [CLI, "hook", "session-start"], {
        input: "{}",
        env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_DIR, CLAUDE_ENV_FILE: file },
      })
      expect(execFileSync("sh", ["-c", `. '${file}' && chochin help`], { encoding: "utf8" })).toContain("search <text>")
    })
  })

  describe("after a compaction", () => {
    it("forgets the shown records, so the next read or edit briefs again", () => {
      const r = repo().write("docs/chochin/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })
      expect(claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })).toBe("")
      handleClaudeEvent("session-start", { session_id: "s1", cwd: r.root, source: "compact" }, { stateDir: dir })
      expect(claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })).toContain("by-scope")
    })

    it("keeps the flagged comments and edited roots", () => {
      const r = repo().write("src/a.ts", "x()\n").commit()
      r.write("src/a.ts", "// one\n// two\n// three\nx()\n")
      const other = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
      const dir = stateDir()
      const input = { session_id: "s1", cwd: r.root }
      claudePreEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })
      expect(claudeStop(input, { stateDir: dir }).block).toBe(true)
      handleClaudeEvent("session-start", { ...input, source: "compact" }, { stateDir: dir })
      const after = claudeStop(input, { stateDir: dir })
      // Comment was kept in `flagged` so it is NOT re-flagged, while `other` was kept in `roots` so lint still runs there.
      expect(after.block).toBe(true)
      expect(after.reason).not.toContain("src/a.ts:1")
      expect(after.reason).toContain(`chochin lint found 1 error(s) in ${other.root}.`)
    })

    it("leaves the state alone on any other start", () => {
      const r = repo().write("docs/chochin/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      claudePreEdit(edit(r, "src/a.cs"), { stateDir: dir })
      handleClaudeEvent("session-start", { session_id: "s1", cwd: r.root, source: "resume" }, { stateDir: dir })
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
    claudePostRead(bash(r, `chochin -C ${other.root} refs a`), { stateDir: dir })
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
      const raw = handleAgyEvent(
        "session-start",
        {
          conversationId: "conv-1",
          workspacePaths: [r.root, r.root],
          cwd: join(r.root, "src"),
        },
        { stateDir: stateDir(), bundle, platform: "darwin" },
      )
      expect(locateRepos([r.root, join(r.root, "src")])).toEqual([{ root: r.root, label: null }])
      const text = injectedText(raw)
      expect(text).toContain("This repo keeps its architecture decisions as records in docs/chochin/adr/ (chochin).")
      expect(text).toContain("node '/Users/dev/it'\\''s/plugins/chochin/lib/chochin.mjs' search <what it does>")
      expect(text).toContain("maintaining-decisions skill")
      expect(text).not.toContain("chochin:maintaining-decisions")
    })

    it("lists multiple distinct workspace repos when workspacePaths contains more than one ADR repo", () => {
      const a = repo()
      const b = repo()
      const raw = handleAgyEvent(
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
        handleAgyEvent(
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
      const opts = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }

      for (const convId of ["grunt-conv-1", "grunt-conv-2", "grunt-conv-3"]) {
        expect(
          handleAgyEvent(
            "post-read",
            {
              conversationId: convId,
              workspacePaths: [r.root],
              toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
            },
            opts,
          ),
        ).toBe("{}")

        const flushed = handleAgyEvent("pre-invocation", { conversationId: convId }, opts)
        const text = injectedText(flushed)
        expect(text).toContain("a  [accepted]")
        expect(text).toContain("b  [accepted]")
        // Second invocation for the same grunt is empty (deduplicated)
        expect(handleAgyEvent("pre-invocation", { conversationId: convId }, opts)).toBe("{}")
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
      const opts = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-deferred"

      expect(
        handleAgyEvent(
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
        handleAgyEvent(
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
        handleAgyEvent(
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

      // Queued in pending, NOT yet marked shown
      const beforeFlush = readSession(conv, dir)
      expect(beforeFlush.shown).toEqual([])
      expect(beforeFlush.pending).toHaveLength(3)

      const firstFlush = handleAgyEvent("pre-invocation", { conversationId: conv }, opts)
      const text = injectedText(firstFlush)
      expect(text).toContain("a  [accepted]")
      expect(text).toContain("docs/chochin/adr/a.md")
      expect(text).toContain("b  [accepted]")
      expect(text).toContain("docs/chochin/adr/b.md")
      expect(text).toContain("c  [accepted]")
      expect(text).toContain("docs/chochin/adr/c.md")

      const afterFlush = readSession(conv, dir)
      expect(afterFlush.pending).toEqual([])
      expect(afterFlush.shown).toHaveLength(3)

      // Subsequent PreInvocation is a no-op
      expect(handleAgyEvent("pre-invocation", { conversationId: conv }, opts)).toBe("{}")
    })
  })

  describe("same-turn read_file + edit_file pre-edit guard", () => {
    it("denies edit_file ONCE with ADR A only (never rule R), then PreInvocation flushes ONLY surviving rule R", () => {
      const r = repo()
        .write("docs/chochin/adr/a.md", record({ title: "ADR A", scope: ["src/**"] }))
        .write(".agents/rules/src.md", '---\ntrigger: glob\nglobs: "src/**"\n---\n\n# Rule R\n\nFollow rule R.\n')
      const dir = stateDir()
      const opts = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-same-turn"

      // 1. PostToolUse (read_file) queues ADR A + rule R
      expect(
        handleAgyEvent(
          "post-read",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      ).toBe("{}")
      expect(readSession(conv, dir).pending.map((p) => p.kind).sort()).toEqual(["adr", "rule"])

      // 2. Same-turn PreToolUse (edit_file) denies ONCE with ADR A ONLY (never dumps rule R!)
      const denyOut = JSON.parse(
        handleAgyEvent(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      )
      expect(denyOut.decision).toBe("deny")
      expect(denyOut.reason).toContain("a  [accepted]")
      expect(denyOut.reason).toContain("docs/chochin/adr/a.md")
      expect(denyOut.reason).not.toContain("Rule R")
      expect(denyOut.reason).not.toContain("Follow rule R")

      // 3. Re-sent edit_file is allowed
      const allowOut = JSON.parse(
        handleAgyEvent(
          "pre-edit",
          {
            conversationId: conv,
            workspacePaths: [r.root],
            toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      )
      expect(allowOut).toEqual({ decision: "allow" })

      // 4. Next PreInvocation flushes ONLY surviving rule R (dropping already-shown ADR A)
      const flushOut = handleAgyEvent("pre-invocation", { conversationId: conv }, opts)
      const text = injectedText(flushOut)
      expect(text).toContain("--- .agents/rules/src.md")
      expect(text).toContain("Follow rule R.")
      expect(text).not.toContain("a  [accepted]")
      expect(text).not.toContain("Records that apply")

      // 5. Subsequent PreInvocation is empty
      expect(handleAgyEvent("pre-invocation", { conversationId: conv }, opts)).toBe("{}")
    })

    it("allows non-edit tools and supports write_file / replace_file_content (TargetFile)", () => {
      const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/**"] }))
      const opts = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      expect(
        JSON.parse(
          handleAgyEvent(
            "pre-edit",
            { conversationId: "c1", workspacePaths: [r.root], toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } } },
            opts,
          ),
        ),
      ).toEqual({ decision: "allow" })

      const deny = JSON.parse(
        handleAgyEvent(
          "pre-edit",
          {
            conversationId: "c1",
            workspacePaths: [r.root],
            toolCall: { name: "replace_file_content", args: { TargetFile: join(r.root, "src/service.cs") } },
          },
          opts,
        ),
      )
      expect(deny.decision).toBe("deny")
      expect(deny.reason).toContain("a  [accepted]")
    })
  })

  describe("compaction reset", () => {
    it("resets both shown and pending, while preserving flagged comments and edited roots", () => {
      const r = repo().write("docs/chochin/adr/a.md", record({ scope: ["src/service.cs"] })).write("docs/chochin/adr/b.md", record({ scope: ["src/b.ts"] })).write("src/b.ts", "x()\n").commit()
      r.write("src/b.ts", "// one\n// two\n// three\nx()\n")
      const other = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
      const dir = stateDir()
      const opts = { stateDir: dir, bundle: BUNDLE_PATH, platform: "darwin" }
      const conv = "conv-compact"

      // Mark ADR A shown via edit_file, queue ADR B in pending via read_file, record `other` in roots, flag comment via stop
      handleAgyEvent(
        "pre-edit",
        { conversationId: conv, workspacePaths: [r.root], toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } } },
        opts,
      )
      handleAgyEvent(
        "pre-edit",
        { conversationId: conv, workspacePaths: [r.root], toolCall: { name: "edit_file", args: { Path: join(other.root, "src/service.cs") } } },
        opts,
      )
      handleAgyEvent(
        "post-read",
        { conversationId: conv, workspacePaths: [r.root], toolCall: { name: "read_file", args: { Path: join(r.root, "src/b.ts") } } },
        opts,
      )
      const firstStop = JSON.parse(
        handleAgyEvent("stop", { conversationId: conv, workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL" }, opts),
      )
      expect(firstStop.decision).toBe("continue")
      expect(firstStop.reason).toContain("src/b.ts:1")
      expect(firstStop.reason).toContain(other.root)

      const beforeCompact = readSession(conv, dir)
      expect(beforeCompact.shown.length).toBeGreaterThan(0)
      expect(beforeCompact.pending.length).toBeGreaterThan(0)
      expect(beforeCompact.flagged.length).toBeGreaterThan(0)
      expect(beforeCompact.roots).toContain(other.root)

      // Compact SessionStart
      handleAgyEvent("session-start", { conversationId: conv, workspacePaths: [r.root], isCompact: true }, opts)

      const afterCompact = readSession(conv, dir)
      expect(afterCompact.shown).toEqual([])
      expect(afterCompact.pending).toEqual([])
      expect(afterCompact.flagged).toEqual(beforeCompact.flagged)
      expect(afterCompact.roots).toEqual(beforeCompact.roots)

      // Pending ADR B was cleared (PreInvocation is now empty)
      expect(handleAgyEvent("pre-invocation", { conversationId: conv }, opts)).toBe("{}")
      // Previously shown ADR A is briefed again on edit
      const afterEdit = JSON.parse(
        handleAgyEvent(
          "pre-edit",
          { conversationId: conv, workspacePaths: [r.root], toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } } },
          opts,
        ),
      )
      expect(afterEdit.decision).toBe("deny")
      expect(afterEdit.reason).toContain("a  [accepted]")
      // Flagged comment is NOT re-flagged, while `other` root is still checked
      const secondStop = JSON.parse(
        handleAgyEvent("stop", { conversationId: conv, workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL" }, opts),
      )
      expect(secondStop.decision).toBe("continue")
      expect(secondStop.reason).not.toContain("src/b.ts:1")
      expect(secondStop.reason).toContain(other.root)
    })
  })

  describe("Stop guards & fail-open", () => {
    const broken = record({ scope: ["nowhere/**"] })

    it("returns decision: continue on terminationReason: NO_TOOL_CALL when lint errors exist", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgyEvent(
          "stop",
          { conversationId: "s-stop", workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL", continuationActive: false, fullyIdle: true },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      )
      expect(out.decision).toBe("continue")
      expect(out.reason).toContain("docs/chochin/adr/a.md: scope glob matches no file: nowhere/**")
    })

    it.each([
      ["terminationReason: USER_CANCELED", { terminationReason: "USER_CANCELED" }],
      ["terminationReason: ERROR", { terminationReason: "ERROR" }],
      ["terminationReason: MAX_INVOCATIONS", { terminationReason: "MAX_INVOCATIONS" }],
      ["continuationActive: true", { terminationReason: "NO_TOOL_CALL", continuationActive: true }],
      ["executionNum > 0", { terminationReason: "NO_TOOL_CALL", executionNum: 1 }],
      ["fullyIdle: false", { terminationReason: "NO_TOOL_CALL", fullyIdle: false }],
    ])("returns decision: allow on %s", (_, overrides) => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const out = JSON.parse(
        handleAgyEvent(
          "stop",
          { conversationId: "s-allow", workspacePaths: [r.root], ...overrides },
          { stateDir: stateDir(), bundle: BUNDLE_PATH },
        ),
      )
      expect(out).toEqual({ decision: "allow" })
    })

    it("never loops on identical lint errors within the same user turn even if continuationActive is omitted", () => {
      const r = repo().write("docs/chochin/adr/a.md", broken)
      const opts = { stateDir: stateDir(), bundle: BUNDLE_PATH }
      const turn1 = { conversationId: "s-loop", workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL", lastUserInput: "turn 1" }
      expect(JSON.parse(handleAgyEvent("stop", turn1, opts)).decision).toBe("continue")
      expect(JSON.parse(handleAgyEvent("stop", turn1, opts))).toEqual({ decision: "allow" })
      // A new user turn re-checks fresh
      const turn2 = { ...turn1, lastUserInput: "turn 2" }
      expect(JSON.parse(handleAgyEvent("stop", turn2, opts)).decision).toBe("continue")
    })

    it.each([
      ["pre-edit", '{"decision":"allow"}'],
      ["stop", '{"decision":"allow"}'],
      ["session-start", "{}"],
      ["post-read", "{}"],
      ["pre-invocation", "{}"],
    ])("fails open on bad JSON for agy %s -> %s", (event, expected) => {
      const res = spawnSync("node", [CLI, "hook", event, "--harness", "agy"], { input: "{not json", encoding: "utf8" })
      expect(res.status).toBe(0)
      expect(res.stdout).toBe(expected)
    })
  })
})

describe("generalized rules.mjs & two-pass mirror dedupe", () => {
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

    expect(matchScopedRules(r.root, ["web/App.tsx"]).items.map((i) => i.file)).toEqual([".agents/rules/ts-js.md"])
    expect(matchScopedRules(r.root, ["src/util.js"]).items.map((i) => i.file)).toEqual([".agents/rules/ts-js.md"])
    expect(matchScopedRules(r.root, ["README.md"]).items).toEqual([])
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
    expect(out).toContain("# Good rule")
    expect(out).not.toContain("# Broken")
    expect(out).not.toContain("# Empty glob")
  })

  it("mirror-dedupes identical stripped bodies across .claude/rules and .agents/rules", () => {
    const body = "# Shared Rule\n\nNever bypass the boundary."
    const r = repo()
      .write(".claude/rules/foo.md", `---\npaths:\n  - "src/**"\n---\n\n${body}\n`)
      .write(".agents/rules/foo.md", `---\ntrigger: glob\nglobs: "src/**"\n---\r\n\r\n${body}\r\n`)

    // 1. On Claude native Read: Pass 1 marks .claude/rules/foo.md silently -> .agents/rules/foo.md is NOT injected
    const claudeDir = stateDir()
    expect(claudePostRead(read(r, "src/service.cs"), { stateDir: claudeDir })).toBe("")
    // Subsequent Bash read also sees it already marked in shown -> still empty
    expect(claudePostRead(bash(r, "cat src/service.cs"), { stateDir: claudeDir })).toBe("")

    // 2. On Claude Bash read (no native dirs): injected ONCE (never twice)
    const bashOut = claudePostRead(bash(r, "cat src/service.cs"), { stateDir: stateDir() })
    expect(bashOut.match(/Never bypass the boundary\./g)).toHaveLength(1)

    // 3. On agy read_file -> PreInvocation: injected ONCE (never twice)
    const agyDir = stateDir()
    const opts = { stateDir: agyDir, bundle: BUNDLE_PATH, platform: "darwin" }
    handleAgyEvent(
      "post-read",
      {
        conversationId: "conv-mirror",
        workspacePaths: [r.root],
        toolCall: { name: "read_file", args: { Path: join(r.root, "src/service.cs") } },
      },
      opts,
    )
    const agyText = injectedText(handleAgyEvent("pre-invocation", { conversationId: "conv-mirror" }, opts))
    expect(agyText).toContain("Never bypass the boundary.")
    expect(agyText.match(/Never bypass the boundary\./g)).toHaveLength(1)
  })
})

describe("shell.mjs edge cases", () => {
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
    expect(slugsInChochinCommands('node.exe "C:\\Users\\v\\plugins\\chochin\\lib\\chochin.mjs" refs bar', r.root).get(r.root)).toEqual([
      "bar",
    ])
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
    expect(slugsInChochinCommands("chochin set my-slug --scope src/a.ts --exemplar src/a.ts", r.root).get(r.root)).toEqual([
      "my-slug",
    ])
    const parsed = parseShellCommand("chochin search foo && cat src/service.cs", r.root)
    expect(parsed.knownSlugsByRoot.size).toBe(0)
    expect(parsed.files).toEqual([join(r.root, "src/service.cs")])
  })

  it("skips heredoc bodies so paths mentioned inside heredocs are not treated as read files", () => {
    const r = repo()
    const cmd = "cat <<'EOF'\nsrc/service.cs\nEOF\n"
    expect(filesIn(cmd, r.root)).toEqual([])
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

    const res = onStop({ scope: { agentKey: "u1", sessionKey: "u1" }, workspaceDirs: [root] }, agyContext({ stateDir: stateDir() }))
    expect(res.block).toBe(true)
    expect(res.reason).toContain("src/a.ts:1")
  })

  it("clears agy lastStopBlock after a new edit so repeated prompts are not permanently suppressed", () => {
    const r = repo().write("docs/chochin/adr/bad.md", record({ scope: ["nowhere/**"] }))
    const dir = stateDir()
    const payload = { conversationId: "agy-repeat", workspacePaths: [r.root], terminationReason: "NO_TOOL_CALL", lastUserInput: "" }

    const first = JSON.parse(handleAgyEvent("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH }))
    expect(first.decision).toBe("continue")

    const immediateRepeat = JSON.parse(handleAgyEvent("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH }))
    expect(immediateRepeat.decision).toBe("allow")

    handleAgyEvent(
      "pre-edit",
      { conversationId: "agy-repeat", workspacePaths: [r.root], toolCall: { name: "edit_file", args: { Path: join(r.root, "src/service.cs") } } },
      { stateDir: dir, bundle: BUNDLE_PATH },
    )

    const afterEdit = JSON.parse(handleAgyEvent("stop", payload, { stateDir: dir, bundle: BUNDLE_PATH }))
    expect(afterEdit.decision).toBe("continue")
  })
})

describe("session.mjs resilience", () => {
  /** @param {string} dir @param {string} scopeKey */
  const sessionPath = (dir, scopeKey) => {
    const hash = createHash("sha256").update(scopeKey).digest("hex").slice(0, 24)
    return join(dir, `chochin-session-${hash}.json`)
  }

  it("resets cleanly to empty state when the session JSON file is corrupt", () => {
    const dir = stateDir()
    const key = "corrupt-agent"
    writeFileSync(sessionPath(dir, key), "{ this is not valid json!!!")

    expect(readSession(key, dir)).toEqual({ shown: [], flagged: [], roots: [], pending: [] })

    withSession(
      key,
      (state) => {
        expect(state).toEqual({ shown: [], flagged: [], roots: [], pending: [] })
        state.shown.push("repo\0adr-a")
      },
      dir,
    )

    expect(readSession(key, dir).shown).toEqual(["repo\0adr-a"])
  })

  it("recovers safely from a stale lock directory (mtime > 5s)", () => {
    const dir = stateDir()
    const key = "stale-lock-agent"
    const lockDir = `${sessionPath(dir, key)}.lock`
    mkdirSync(lockDir)
    const tenSecondsAgo = new Date(Date.now() - 10_000)
    utimesSync(lockDir, tenSecondsAgo, tenSecondsAgo)

    const result = withSession(
      key,
      (state) => {
        state.shown.push("repo\0recovered")
        return "ok"
      },
      dir,
    )

    expect(result).toBe("ok")
    expect(existsSync(lockDir)).toBe(false)
    expect(readSession(key, dir).shown).toEqual(["repo\0recovered"])
  })
})
