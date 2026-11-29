// @ts-check
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"
import { preEdit } from "../src/hooks/pre-edit.mjs"
import { postRead } from "../src/hooks/post-read.mjs"
import { stop } from "../src/hooks/stop.mjs"
import { defineCommand, forgetShown, reposAt, sessionLine, versionWarning } from "../src/hooks/session-start.mjs"
import { nudge } from "../src/hooks/nudge.mjs"
import { makeRepo, record } from "./fixture.mjs"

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

/** @param {string} name @param {string} stdin */
function runHook(name, stdin) {
  const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url))
  return execFileSync("node", [cli, "hook", name], { input: stdin, encoding: "utf8" })
}

/** @param {ReturnType<typeof makeRepo>} r @param {string} file @param {string} [session] */
const edit = (r, file, session = "s1") => ({ session_id: session, cwd: r.root, tool_input: { file_path: join(r.root, file) } })

/** @param {ReturnType<typeof makeRepo>} r @param {string} file @param {string} [agent] */
const read = (r, file, agent) => ({ session_id: "s1", agent_id: agent, cwd: r.root, tool_name: "Read", tool_input: { file_path: join(r.root, file) } })
/** @param {ReturnType<typeof makeRepo>} r @param {string} command */
const bash = (r, command) => ({ session_id: "s1", cwd: r.root, tool_name: "Bash", tool_input: { command } })

describe("pre-edit hook", () => {
  it("lists a record whose scope covers the file, with the reason and the follow rule", () => {
    const r = repo().write("docs/adr/by-scope.md", record({ title: "By scope", scope: ["src/**/*.cs"] }))
    const context = preEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })
    expect(context.split("\n")).toEqual([
      "Edit paused once: read the records that apply to src/service.cs (chochin show <slug> prints one in full), then send the edit again, changed if it needs to be. These won't pause an edit again this session (chochin for <path> lists them).",
      "  by-scope  [accepted]  By scope — Do the thing.  (scope src/**/*.cs)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintaining-decisions skill).",
    ])
  })

  it("lists a record by a marker in the file", () => {
    const r = repo()
      .write("docs/adr/by-marker.md", record({ scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/service.cs", "// ADR by-marker: why\n")
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })).toContain("(marker src/service.cs:1)")
  })

  it("flags an undecided record as an open question", () => {
    const r = repo()
      .write("docs/adr/open.md", record({ status: "undecided" }))
      .write("src/service.cs", "// ADR open: why\n")
    const context = preEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })
    expect(context).toContain("open  [undecided]")
    expect(context).toContain("An undecided record is an open question")
    expect(context).not.toContain("Follow the accepted records")
  })

  it("names a stale marker and its replacement", () => {
    const r = repo()
      .write("docs/adr/old.md", record({ status: "superseded", supersededBy: "new", scope: ["web/**"] }))
      .write("docs/adr/new.md", record({ supersedes: ["old"], scope: ["web/**"] }))
      .write("web/x.ts", "")
      .write("src/service.cs", "// ADR old: why\n")
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: stateDir() })).toContain(
      "stale marker src/service.cs:1 names old (superseded by new); migrate it while you're here",
    )
  })

  it("pauses on each record once per session, so the re-sent edit passes", () => {
    const r = repo().write("docs/adr/a.md", record()).write("src/other.cs", "")
    const dir = stateDir()
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
    expect(preEdit(edit(r, "src/other.cs"), { stateDir: dir })).toBe("")
    expect(preEdit(edit(r, "src/other.cs", "s2"), { stateDir: dir })).toContain("a  [accepted]")
  })

  it("reads the records of the file's repo, not the session's", () => {
    const r = repo().write("docs/adr/a.md", record())
    const other = repo()
    expect(preEdit({ ...edit(r, "src/service.cs"), cwd: other.root }, { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("matches a file that doesn't exist yet against scopes", () => {
    const r = repo().write("docs/adr/a.md", record())
    expect(preEdit(edit(r, "src/new/thing.cs"), { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it.each([
    ["no record applies", (/** @type {ReturnType<typeof makeRepo>} */ r) => edit(r, "README.md")],
    ["the file is in no repo", (/** @type {ReturnType<typeof makeRepo>} */ r) => ({ ...edit(r, "x"), tool_input: { file_path: "/etc/hosts" } })],
    ["there's no file path", (/** @type {ReturnType<typeof makeRepo>} */ r) => ({ session_id: "s1", cwd: r.root, tool_input: {} })],
  ])("prints nothing when %s", (_, input) => {
    const r = repo().write("docs/adr/a.md", record())
    expect(preEdit(input(r), { stateDir: stateDir() })).toBe("")
  })

  it("emits a PreToolUse deny with the records as the reason", () => {
    const r = repo().write("docs/adr/a.md", record())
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

describe("post-read hook", () => {

  it("briefs on the records for a file read with Read", () => {
    const r = repo().write("docs/adr/a.md", record({ title: "A" }))
    expect(postRead(read(r, "src/service.cs"), { stateDir: stateDir() }).split("\n")).toEqual([
      "Records that apply to what you just read (each is told once; chochin show <slug> prints one in full, chochin for <path> lists them again):",
      "  a  [accepted]  A — Do the thing.  (scope src/**)",
      "Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintaining-decisions skill).",
    ])
  })

  it.each([
    "cat src/service.cs",
    "sed -n '1,40p' src/service.cs | head",
    "git mv src/service.cs src/moved.cs",
    "grep -n Delete --include=x src/service.cs",
  ])("finds the files a Bash command names: %s", (command) => {
    const r = repo().write("docs/adr/a.md", record())
    expect(postRead(bash(r, command), { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("follows a cd inside the command to another repo", () => {
    const r = repo().write("docs/adr/a.md", record())
    const other = repo()
    const input = { ...bash(r, `cd ${r.root} && cat src/service.cs`), cwd: other.root }
    expect(postRead(input, { stateDir: stateDir() })).toContain("a  [accepted]")
  })

  it("skips directories and words that aren't files", () => {
    const r = repo().write("docs/adr/a.md", record())
    expect(postRead(bash(r, "grep -rn Delete src/ && echo src/nothing.cs"), { stateDir: stateDir() })).toBe("")
  })

  it("tells each record once per agent, and again to a subagent", () => {
    const r = repo().write("docs/adr/a.md", record()).write("src/other.cs", "")
    const dir = stateDir()
    expect(postRead(read(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(postRead(read(r, "src/other.cs"), { stateDir: dir })).toBe("")
    expect(postRead(read(r, "src/other.cs", "sub1"), { stateDir: dir })).toContain("a  [accepted]")
  })

  it("shares what was told with the pre-edit hook, so an edit after a read isn't paused", () => {
    const r = repo().write("docs/adr/a.md", record())
    const dir = stateDir()
    postRead(read(r, "src/service.cs"), { stateDir: dir })
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
  })

  it.each([
    ["reading the record", (/** @type {ReturnType<typeof makeRepo>} */ r) => read(r, "docs/adr/a.md")],
    ["running chochin on it", (/** @type {ReturnType<typeof makeRepo>} */ r) => bash(r, "chochin set a --scope 'src/**'")],
    ["running the vendored build on it", (/** @type {ReturnType<typeof makeRepo>} */ r) => bash(r, "node tools/chochin.mjs refs a")],
  ])("treats a record as known after %s", (_, known) => {
    const r = repo().write("docs/adr/a.md", record())
    const dir = stateDir()
    expect(postRead(known(r), { stateDir: dir })).toBe("")
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toBe("")
  })

  it("emits PostToolUse additionalContext", () => {
    const r = repo().write("docs/adr/a.md", record())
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

    it("adds the rules a Bash read's files match, each once, and again after a compaction", async () => {
      const r = withRules(repo())
      const dir = stateDir()
      expect(postRead(bash(r, "cat src/service.cs"), { stateDir: dir }).split("\n")).toEqual([
        "Rules that apply to what you just read (each is told once):",
        "--- .claude/rules/area/src.md",
        "# Src rule",
        "",
        "Do X.",
      ])
      expect(postRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toBe("")
      await forgetShown({ session_id: "s1", source: "compact" }, dir)
      expect(postRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toContain("# Src rule")
    })

    it("only marks them after a Read, which Claude Code answers with them itself", () => {
      const r = withRules(repo())
      const dir = stateDir()
      expect(postRead(read(r, "src/service.cs"), { stateDir: dir })).toBe("")
      expect(postRead(bash(r, "cat src/service.cs"), { stateDir: dir })).toBe("")
    })

    it("comes after the ADR briefing, from the read file's repo", () => {
      const r = withRules(repo()).write("docs/adr/a.md", record())
      const other = repo().write(".claude/rules/other.md", '---\npaths: ["src/**"]\n---\n\n# Other rule\n')
      const out = postRead({ ...bash(r, `cd ${r.root} && cat src/service.cs`), cwd: other.root }, { stateDir: stateDir() })
      expect(out.indexOf("a  [accepted]")).toBeLessThan(out.indexOf("# Src rule"))
      expect(out).not.toContain("Other rule")
    })
  })
})

describe("stop hook", () => {
  const broken = record({ scope: ["nowhere/**"] })

  it("passes a clean tree without linting", () => {
    const r = repo().write("docs/adr/a.md", broken).commit()
    expect(stop({ cwd: r.root })).toEqual({ block: false, reason: "" })
  })

  it("blocks a changed tree with lint errors, listing them", () => {
    const r = repo().write("docs/adr/a.md", broken)
    const { block, reason } = stop({ cwd: r.root })
    expect(block).toBe(true)
    expect(reason).toContain("docs/adr/a.md: scope glob matches no file: nowhere/**")
    expect(reason).toContain("chochin set")
  })

  it("lets the turn end once it has already blocked", () => {
    const r = repo().write("docs/adr/a.md", broken)
    expect(stop({ cwd: r.root, stop_hook_active: true }).block).toBe(false)
  })

  it("doesn't block on warnings", () => {
    const r = repo()
      .write("docs/adr/old.md", record({ status: "superseded", supersededBy: "new" }))
      .write("docs/adr/new.md", record({ supersedes: ["old"] }))
      .write("src/a.ts", "// ADR old: why\n")
    expect(stop({ cwd: r.root }).block).toBe(false)
  })

  describe("long comments", () => {
    const LONG = "// one\n// two\n// three\n"
    /** @param {ReturnType<typeof makeRepo>} r */
    const input = (r) => ({ session_id: "s1", cwd: r.root })

    it("blocks on a long comment in the changes, pointing at flow 7", () => {
      const r = repo().write("src/a.ts", LONG)
      const { block, reason } = stop(input(r), { stateDir: stateDir() })
      expect(block).toBe(true)
      expect(reason.split("\n")).toEqual([
        "1 comment(s) longer than 2 lines in or near your changes. Classify each one by the comment rule in RULES.md before finishing (chochin:maintaining-decisions flow 7, Long comment):",
        "  src/a.ts:1  // one",
      ])
    })

    it("flags a WHY: block too, so the tag can't switch the check off", () => {
      const r = repo().write("src/a.ts", "// WHY: one\n// two\n// three\n")
      expect(stop(input(r), { stateDir: stateDir() }).block).toBe(true)
    })

    /** @param {number} gap lines between the comment's last line and the changed line */
    const changedAfter = (gap, comment = LONG) => {
      const filler = "x()\n".repeat(gap - 1)
      const r = repo().write("src/a.ts", `${comment}${filler}x()\n`).commit()
      return r.write("src/a.ts", `${comment}${filler}y()\n`)
    }

    it("flags an untouched long comment within 13 lines of a change", () => {
      const { block, reason } = stop(input(changedAfter(13)), { stateDir: stateDir() })
      expect(block).toBe(true)
      expect(reason).toContain("src/a.ts:1  // one")
    })

    it("ignores long comments further than 13 lines from the changes", () => {
      expect(stop(input(changedAfter(14)), { stateDir: stateDir() }).block).toBe(false)
    })

    it("skips an untouched WHY: block near a change, since it's already classified", () => {
      const r = changedAfter(1, "// WHY: one\n// two\n// three\n")
      expect(stop(input(r), { stateDir: stateDir() }).block).toBe(false)
    })

    it("flags a block once per session, and again once it's edited", () => {
      const r = repo().write("src/a.ts", LONG)
      const dir = stateDir()
      expect(stop(input(r), { stateDir: dir }).block).toBe(true)
      expect(stop(input(r), { stateDir: dir }).block).toBe(false)
      r.write("src/a.ts", "// one\n// two\n// three, edited\n")
      expect(stop(input(r), { stateDir: dir }).block).toBe(true)
    })

    it("lists lint errors first, then the comments, in one reason", () => {
      const r = repo().write("docs/adr/a.md", broken).write("src/a.ts", LONG)
      const { reason } = stop(input(r), { stateDir: stateDir() })
      expect(reason.indexOf("scope glob matches no file")).toBeLessThan(reason.indexOf("src/a.ts:1"))
    })

    it("lets the turn end once it has already blocked", () => {
      const r = repo().write("src/a.ts", LONG)
      expect(stop({ ...input(r), stop_hook_active: true }, { stateDir: stateDir() }).block).toBe(false)
    })
  })

  it("emits a block decision with the reason", () => {
    const r = repo().write("docs/adr/a.md", broken)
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
    expect(() => runHook("nope", "{}")).toThrow(/Unknown hook "nope"; expected one of: session-start, pre-edit, post-read, stop, nudge/)
  })
})

describe("session-start hook", () => {
  it("is silent outside any ADR repo", () => {
    expect(runHook("session-start", "{}")).toBe("")
    expect(sessionLine(reposAt(stateDir()))).toBe("")
  })

  it("inside an ADR repo, says where the records are and how many questions are open", () => {
    const r = repo().write("decisions/q.md", record({ status: "undecided" })).write(".chochin.yaml", "records: decisions\n")
    const line = sessionLine(reposAt(join(r.root, "src")))
    expect(line).toContain("records in decisions/ (chochin)")
    expect(line).toContain("run `chochin search <what it does>`")
    expect(line).toContain("(1 now: `chochin list --status undecided`)")
  })

  it("ends with the read commands as `chochin help` describes them, so a new command needs no doc edit", () => {
    const line = sessionLine(reposAt(repo().root))
    const help = line.slice(line.indexOf("Commands that read the records (`chochin help` lists every command):"))
    for (const command of ["list [--tag t]", "search <text>", "for <path>...", "for --diff <ref>", "show <slug>...", "refs <slug>"])
      expect(help).toContain(`  ${command}`)
    expect(help).not.toContain("--markdown")
    expect(help).not.toContain("  new <slug>")
  })

  it("in a directory holding ADR repos, lists them, through symlinks", () => {
    const context = stateDir()
    mkdirSync(join(context, "repos"))
    symlinkSync(repo().root, join(context, "repos/web"))
    mkdirSync(join(context, "repos/plain"))
    const line = sessionLine(reposAt(context))
    expect(line.split("\n").slice(0, 2)).toEqual([
      "These repos keep their architecture decisions as records (chochin):",
      "  repos/web: records in docs/adr/, 0 open question(s)",
    ])
    expect(line).toContain("chochin -C <repo> search")
    expect(line).toContain("run as `chochin -C <repo> <command>`")
    expect(line).toContain("  show <slug>...")
  })

  it("in an ADR repo that holds ADR repos, says where its own records are, then lists them", () => {
    const context = repo()
    symlinkSync(repo().write("docs/adr/q.md", record({ status: "undecided" })).root, join(context.root, "web"))
    const line = sessionLine(reposAt(context.root))
    expect(line).toContain("run `chochin search <what it does>`")
    expect(line.split("\n").slice(2, 4)).toEqual([
      "The repos below it keep their own records, for their own files (chochin):",
      "  web: records in docs/adr/, 1 open question(s)",
    ])
    expect(line).toContain("chochin -C <repo> search")
  })

  describe("version check", () => {
    /** @param {string} version */
    const vendored = (version) => repo().write("tools/chochin.mjs", `#!/usr/bin/env node\n// chochin ${version}\n`)

    it("is silent when the vendored copy matches, or there is none", () => {
      expect(versionWarning(reposAt(vendored("1.2.0").root), "1.2.0")).toBe("")
      expect(versionWarning(reposAt(repo().root), "1.2.0")).toBe("")
    })

    it("tells the person to vendor when the plugin is newer", () => {
      expect(versionWarning(reposAt(vendored("1.1.0").root), "1.2.0")).toBe(
        "chochin: the plugin is 1.2.0 but this repo's tools/chochin.mjs, which CI runs, is 1.1.0; ask Claude to run chochin vendor, in a pull request of its own.",
      )
    })

    it("tells the person to update the plugin when it's older", () => {
      expect(versionWarning(reposAt(vendored("2.0.0").root), "1.2.0")).toContain("update the plugin: claude plugin marketplace update")
    })

    it("names each repo under a context directory", () => {
      const context = stateDir()
      symlinkSync(vendored("1.1.0").root, join(context, "mwl"))
      expect(versionWarning(reposAt(context), "1.2.0")).toContain("but mwl's tools/chochin.mjs")
    })
  })

  it("emits SessionStart additionalContext", () => {
    const r = repo()
    const out = JSON.parse(runHook("session-start", JSON.stringify({ cwd: r.root, source: "startup" })))
    expect(out.hookSpecificOutput.hookEventName).toBe("SessionStart")
    expect(out.hookSpecificOutput.additionalContext).toContain("records in docs/adr/")
  })

  describe("the chochin command", () => {
    const plugin = fileURLToPath(new URL("../plugin", import.meta.url))
    const envFile = () => join(stateDir(), "env.sh")

    it("is defined in the env file as a function running the plugin's launcher, once", () => {
      const file = envFile()
      writeFileSync(file, "export OTHER=1\n")
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file })
      defineCommand({ CLAUDE_PLUGIN_ROOT: "/p/it's", CLAUDE_ENV_FILE: file })
      expect(readFileSync(file, "utf8")).toBe(`export OTHER=1\nchochin() { '/p/it'\\''s/scripts/chochin' "$@"; }\n`)
    })

    it("names a Windows plugin root with forward slashes", () => {
      const file = envFile()
      defineCommand({ CLAUDE_PLUGIN_ROOT: "C:\\Users\\v\\chochin", CLAUDE_ENV_FILE: file })
      expect(readFileSync(file, "utf8")).toContain("'C:/Users/v/chochin/scripts/chochin'")
    })

    it("is not defined outside a plugin hook", () => {
      const file = envFile()
      defineCommand({ CLAUDE_ENV_FILE: file })
      defineCommand({ CLAUDE_PLUGIN_ROOT: plugin })
      expect(existsSync(file)).toBe(false)
    })

    it.skipIf(process.platform === "win32")("runs the bundle in a shell that sources the env file", () => {
      const file = envFile()
      execFileSync("node", [fileURLToPath(new URL("../src/cli.mjs", import.meta.url)), "hook", "session-start"], {
        input: "{}",
        env: { ...process.env, CLAUDE_PLUGIN_ROOT: plugin, CLAUDE_ENV_FILE: file },
      })
      expect(execFileSync("sh", ["-c", `. '${file}' && chochin help`], { encoding: "utf8" })).toContain("search <text>")
    })
  })

  describe("after a compaction", () => {
    it("forgets the shown records, so the next read or edit briefs again", async () => {
      const r = repo().write("docs/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      preEdit(edit(r, "src/a.cs"), { stateDir: dir })
      expect(preEdit(edit(r, "src/a.cs"), { stateDir: dir })).toBe("")
      await forgetShown({ session_id: "s1", cwd: r.root, source: "compact" }, dir)
      expect(preEdit(edit(r, "src/a.cs"), { stateDir: dir })).toContain("by-scope")
    })

    it("keeps the flagged comments", async () => {
      const r = repo().write("src/a.ts", "x()\n").commit()
      r.write("src/a.ts", "// one\n// two\n// three\nx()\n")
      const dir = stateDir()
      const input = { session_id: "s1", cwd: r.root }
      expect(stop(input, { stateDir: dir }).block).toBe(true)
      await forgetShown({ ...input, source: "compact" }, dir)
      expect(stop(input, { stateDir: dir }).block).toBe(false)
    })

    it("leaves the state alone on any other start", async () => {
      const r = repo().write("docs/adr/by-scope.md", record({ scope: ["src/**"] }))
      const dir = stateDir()
      preEdit(edit(r, "src/a.cs"), { stateDir: dir })
      await forgetShown({ session_id: "s1", cwd: r.root, source: "resume" }, dir)
      expect(preEdit(edit(r, "src/a.cs"), { stateDir: dir })).toBe("")
    })
  })
})

describe("a session across several repos", () => {
  const broken = record({ scope: ["nowhere/**"] })

  it("tells a record once per repo, so a same-named one in another repo is still told", () => {
    const r = repo().write("docs/adr/a.md", record())
    const other = repo().write("docs/adr/a.md", record())
    const dir = stateDir()
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
    expect(preEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })).toContain("a  [accepted]")
  })

  it("counts a record run through chochin -C as known in that repo only", () => {
    const r = repo().write("docs/adr/a.md", record())
    const other = repo().write("docs/adr/a.md", record())
    const dir = stateDir()
    postRead(bash(r, `chochin -C ${other.root} refs a`), { stateDir: dir })
    expect(preEdit({ ...edit(other, "src/service.cs"), cwd: r.root }, { stateDir: dir })).toBe("")
    expect(preEdit(edit(r, "src/service.cs"), { stateDir: dir })).toContain("a  [accepted]")
  })

  it("Stop checks every repo the session edited, naming the ones outside the cwd's", () => {
    const r = repo()
    const other = repo().write("docs/adr/a.md", broken)
    const dir = stateDir()
    preEdit({ ...edit(other, "src/a.ts"), cwd: r.root }, { stateDir: dir })
    const { block, reason } = stop({ session_id: "s1", cwd: r.root }, { stateDir: dir })
    expect(block).toBe(true)
    expect(reason).toContain(`chochin lint found 1 error(s) in ${other.root}.`)
  })

  it("Stop checks a subagent's edits too", () => {
    const r = repo()
    const other = repo().write("docs/adr/a.md", broken)
    const dir = stateDir()
    preEdit({ ...edit(other, "src/a.ts"), cwd: r.root, agent_id: "sub1" }, { stateDir: dir })
    expect(stop({ session_id: "s1", cwd: r.root }, { stateDir: dir }).block).toBe(true)
  })

  it("Stop leaves a repo the session only read", () => {
    const r = repo()
    const other = repo().write("docs/adr/a.md", broken)
    const dir = stateDir()
    postRead({ ...read(other, "docs/adr/a.md"), cwd: r.root }, { stateDir: dir })
    expect(stop({ session_id: "s1", cwd: r.root }, { stateDir: dir }).block).toBe(false)
  })

  it("Stop works from a cwd that isn't an ADR repo", () => {
    const other = repo().write("docs/adr/a.md", broken)
    const dir = stateDir()
    preEdit({ ...edit(other, "src/a.ts"), cwd: stateDir() }, { stateDir: dir })
    expect(stop({ session_id: "s1", cwd: stateDir() }, { stateDir: dir }).block).toBe(true)
  })
})

describe("nudge hook", () => {
  /** @param {Record<string, { scope: string, projectPath?: string }[]>} plugins */
  function configDir(plugins) {
    const dir = stateDir()
    mkdirSync(join(dir, "plugins"))
    writeFileSync(join(dir, "plugins/installed_plugins.json"), JSON.stringify({ version: 2, plugins }))
    return dir
  }

  it("tells the person how to install chochin when no install applies", () => {
    expect(nudge(stateDir(), "/work/app")).toMatch(/chochin plugin isn't installed.*claude plugin install chochin@/)
    expect(nudge(stateDir(), "/work/app")).toContain("github.com/chikipipiki/chochin")
    expect(nudge(configDir({ "other@x": [{ scope: "user" }] }), "/work/app")).not.toBe("")
    expect(nudge(configDir({ "chochin@x": [{ scope: "project", projectPath: "/work/chochin" }] }), "/work/app")).not.toBe("")
  })

  it("is silent beside a chochin install from any marketplace, at user scope or for a project holding the session", () => {
    expect(nudge(configDir({ "chochin@other-marketplace": [{ scope: "user" }] }), "/work/app")).toBe("")
    expect(nudge(configDir({ "chochin@chochin": [{ scope: "project", projectPath: "/work" }] }), "/work/app")).toBe("")
  })

  it("says nothing when the install list can't be read", () => {
    const dir = stateDir()
    mkdirSync(join(dir, "plugins"))
    writeFileSync(join(dir, "plugins/installed_plugins.json"), "{ not json")
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url))
    const out = execFileSync("node", [cli, "hook", "nudge"], { input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: dir } })
    expect(out).toBe("")
  })

  it("writes the message for the person, not the agent", () => {
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url))
    const out = execFileSync("node", [cli, "hook", "nudge"], { input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: stateDir() } })
    expect(Object.keys(JSON.parse(out))).toEqual(["systemMessage"])
  })
})
