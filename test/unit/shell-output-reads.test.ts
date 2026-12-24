// Shell reads whose arguments name no file the hook can stat: globs and braces (the hook sees the command before the
// shell expands them), `git -C`, `git show <rev>:<path>`, and searches of a directory or of nothing named, whose files
// come from the command's output (Claude Code's `tool_response.stdout`, agy's `result`; see grep-printed-files.test.ts).
// Without the output those searches brief nothing.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, afterEach, describe, expect, it, vi } from "vitest"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { ClaudeAdapter } from "../../src/hooks/adapters/claude.ts"
import { shellGlobstar } from "../../src/hooks/adapters/claude.ts"
import { diffHeaderFiles, expandBraces, expandGlob, parseShellCommand } from "../../src/hooks/shell.ts"
import { BUNDLE_PATH, makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((c) => c())
  vi.unstubAllEnvs()
})

/** The review's repo: `a` covers src/**, src/a.ts and src/b.ts committed, src/a.ts then changed (so `git diff` prints). */
function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  r.write("docs/chochin/adr/a.md", record({ title: "Rec A", scope: ["src/**"] }))
    .write("src/a.ts", "export const a = 1\n")
    .write("src/b.ts", "export const b = 1\n")
    .commit()
  return r.write("src/a.ts", "export const a = 2\n")
}

function stateDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-state-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function claudeRead(r: RepoFixture, command: string, stdout: string): string {
  const raw = new ClaudeAdapter({ stateDir: stateDir() }).handle("post-read", {
    session_id: "s1",
    cwd: r.root,
    tool_name: "Bash",
    tool_use_id: "t1",
    tool_input: { command },
    tool_response: { stdout, stderr: "", interrupted: false },
  })
  return raw ? ((JSON.parse(raw) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput
    ?.additionalContext ?? "") : ""
}

/** What the command prints in the repo, as Claude Code's Bash tool gets it. */
function output(r: RepoFixture, command: string): string {
  return execFileSync("bash", ["-c", command], { cwd: r.root, encoding: "utf8" })
}

/** The files `command` reads given `stdout`, repo-relative and sorted. */
function readRels(r: RepoFixture, command: string, stdout: string): string[] {
  return parseShellCommand(command, r.root, { stdout })
    .files.map((f) => f.slice(r.root.length + 1))
    .sort()
}

const SUMMARY = "a  [accepted]  Rec A — Do the thing."

describe.skipIf(process.platform === "win32")("each row of the review's table briefs rec a (Claude Code, real output)", () => {
  // A search's lines say only that a word matched: the record is named, its summary left for a read or the edit pause.
  it.each([
    ['grep -rn "const" src/', ["src/a.ts", "src/b.ts"], "named"],
    ["grep -n const src/a.ts", ["src/a.ts"], "named"],
    ["git grep -n const", ["src/a.ts", "src/b.ts"], "named"],
    ["cat src/*.ts", ["src/a.ts", "src/b.ts"], "summary"],
    ["grep -n const src/*.ts", ["src/a.ts", "src/b.ts"], "named"],
    ["head -20 src/{a,b}.ts", ["src/a.ts", "src/b.ts"], "summary"],
    ["git show HEAD:src/a.ts", ["src/a.ts"], "summary"],
    ["git -C src diff HEAD -- a.ts", ["src/a.ts"], "summary"],
    ["git diff", ["src/a.ts"], "summary"],
    ["cat src/a.ts", ["src/a.ts"], "summary"],
  ])("%s", (command, files, told) => {
    const r = repo()
    const stdout = output(r, command)
    expect(readRels(r, command, stdout)).toEqual(files)
    const out = claudeRead(r, command, stdout)
    expect(out).toContain("a  [accepted]  Rec A")
    if (told === "summary") {
      expect(out).toContain(SUMMARY)
      for (const f of files) expect(out).toContain(f)
    } else {
      expect(out).not.toContain(SUMMARY)
      expect(out).toContain("named only")
    }
  })

  it("rg with no path: its output lines (`path:line`, no tty) name the files", () => {
    const r = repo()
    const stdout = "src/a.ts:export const a = 2\nsrc/b.ts:export const b = 1\n"
    expect(readRels(r, "rg const", stdout)).toEqual(["src/a.ts", "src/b.ts"])
    expect(claudeRead(r, "rg const", stdout)).toContain("\n  a  [accepted]  Rec A")
  })

  it("a search that printed nothing, or a command that names a file, reads nothing more from the output", () => {
    const r = repo()
    expect(claudeRead(r, "grep -rn nothing-here src/", "")).toBe("")
    // `cat` names its file: lines of its output that look like grep lines are not taken.
    const files = parseShellCommand("cat src/b.ts", r.root, { stdout: "src/a.ts:1:x\n" }).files
    expect(files).toEqual([join(r.root, "src/b.ts")])
  })

  it("agy without a `result`: a directory search briefs nothing (its output is unknown)", () => {
    const r = repo()
    const dir = stateDir()
    const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    agy.handle("post-read", { ...base, toolCall: { name: "run_command", args: { CommandLine: 'grep -rn "const" src/' } } })
    expect(agy.handle("pre-invocation", base)).toBe("{}")
  })
})

describe.skipIf(process.platform === "win32")("a quoted filter is the command's, not a file list (review 5)", () => {
  /** The review's repo plus a root-level config file that an unquoted `*.ts` would name. */
  function rootConfigRepo(): RepoFixture {
    const r = repo().write("vite.config.ts", "export default {}\n")
    r.git("add", "vite.config.ts")
    return r
  }

  it.each([
    ["git grep -n const -- '*.ts'", ["src/a.ts", "src/b.ts"]],
    ["git diff -- '*.ts'", ["src/a.ts"]],
  ])("%s briefs from its real output", (command, files) => {
    const r = rootConfigRepo()
    const stdout = output(r, command)
    expect(readRels(r, command, stdout)).toEqual(files)
    expect(claudeRead(r, command, stdout)).toContain("a  [accepted]  Rec A")
  })

  it.each(["rg -n const -g '*.ts'", "rg -n const --glob '*.ts'"])("%s briefs from rg's no-tty output", (command) => {
    const r = rootConfigRepo()
    const stdout = "src/a.ts:1:export const a = 2\nsrc/b.ts:1:export const b = 1\n"
    expect(readRels(r, command, stdout)).toEqual(["src/a.ts", "src/b.ts"])
    expect(claudeRead(r, command, stdout)).toContain("a  [accepted]  Rec A")
  })

  it("a quoted filter doesn't count a root file as read; an unquoted one is the shell's file list", () => {
    const r = rootConfigRepo()
    const quoted = "git grep -n const -- '*.ts'"
    expect(parseShellCommand(quoted, r.root, { stdout: output(r, quoted) }).files).toEqual([
      join(r.root, "src/a.ts"),
      join(r.root, "src/b.ts"),
    ])
    expect(parseShellCommand('cat "src/*.ts"', r.root).files).toEqual([])
    // Unquoted, the shell passes the files the glob names, so those are the reads and the output adds nothing.
    expect(parseShellCommand("git diff -- *.ts", r.root, { stdout: output(r, "git diff -- src/a.ts") }).files).toEqual([
      join(r.root, "vite.config.ts"),
    ])
    expect(parseShellCommand("git diff -- src/*.ts", r.root).files).toEqual([
      join(r.root, "src/a.ts"),
      join(r.root, "src/b.ts"),
    ])
  })
})

/** Records rec-a, rec-b and rec-c, one per depth under src/. */
function deepRepo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
    .write("docs/chochin/adr/rec-a.md", record({ title: "Rec A", scope: ["src/a.ts"] }))
    .write("docs/chochin/adr/rec-b.md", record({ title: "Rec B", scope: ["src/sub/b.ts"] }))
    .write("docs/chochin/adr/rec-c.md", record({ title: "Rec C", scope: ["src/sub/deep/c.ts"] }))
    .write("src/a.ts", "export const a = 1\n")
    .write("src/sub/b.ts", "export const b = 1\n")
    .write("src/sub/deep/c.ts", "export const c = 1\n")
    .commit()
}

describe.skipIf(process.platform === "win32")("an unquoted `**/` follows the hook's shell", () => {
  it.each(["grep -n const src/**/*.ts", "head -5 src/**/*.ts"])("zsh (SHELL=/bin/zsh): %s briefs every depth", (command) => {
    vi.stubEnv("SHELL", "/bin/zsh")
    const r = deepRepo()
    // What zsh prints: all three files (given here, so the test runs where zsh is not installed).
    const out = claudeRead(r, command, "src/a.ts:1:x\nsrc/sub/b.ts:1:x\nsrc/sub/deep/c.ts:1:x\n")
    for (const slug of ["rec-a", "rec-b", "rec-c"]) expect(out).toContain(`${slug}  [accepted]`)
  })

  it.each(["grep -n const src/**/*.ts", "head -5 src/**/*.ts"])("bash (SHELL=/bin/bash): %s is src/*/*.ts", (command) => {
    vi.stubEnv("SHELL", "/bin/bash")
    const r = deepRepo()
    const out = claudeRead(r, command, output(r, command))
    expect(out).toContain("rec-b  [accepted]")
    expect(out).not.toContain("rec-a  [accepted]")
    expect(out).not.toContain("rec-c  [accepted]")
  })
})

describe.skipIf(process.platform === "win32")("bash forms the hook used to miss (review 6)", () => {
  it.each([
    "cat app/[id]/page.tsx",
    "sed -n '1,40p' app/[id]/page.tsx",
    "cat 'app/[id]/page.tsx'",
  ])("a glob that matches nothing is passed as written: %s", (command) => {
    const r = makeRepo()
    cleanups.push(r.cleanup)
    r.write("docs/chochin/adr/rec-a.md", record({ title: "Rec A", scope: ["app/**"] }))
      .write("app/[id]/page.tsx", "export default 1\n")
      .commit()
    expect(claudeRead(r, command, output(r, command))).toContain("rec-a  [accepted]")
  })

  it.each([
    "if [ -f src/a.ts ]; then cat src/a.ts; fi",
    "for f in src/a.ts; do head -20 src/a.ts; done",
    "{ cat src/a.ts; }",
    "! grep -n const src/a.ts",
    "if true; then :; else cat src/a.ts; fi",
  ])("a command after a keyword or grouping is classified: %s", (command) => {
    const r = repo()
    const stdout = execFileSync("bash", ["-c", `${command}; true`], { cwd: r.root, encoding: "utf8" })
    expect(claudeRead(r, command, stdout)).toContain("a  [accepted]  Rec A")
  })

  it("a keyword alone is not a command: `then`, `do` and `!` before a non-read brief nothing", () => {
    const r = repo()
    expect(claudeRead(r, "if true; then ls src/a.ts; fi", "src/a.ts\n")).toBe("")
    expect(claudeRead(r, "! test -f src/a.ts", "")).toBe("")
  })
})

describe("agy: run_command's Cwd is the shell's directory", () => {
  it("a relative read resolves against Cwd, not the workspace", () => {
    const r = makeRepo()
    cleanups.push(r.cleanup)
    r.write("docs/chochin/adr/rec-root.md", record({ title: "Rec Root", scope: ["src/**"] }))
      .write("docs/chochin/adr/rec-web.md", record({ title: "Rec Web", scope: ["packages/web/**"] }))
      .write("src/index.ts", "x\n")
      .write("packages/web/src/index.ts", "y\n")
      .commit()
    const dir = stateDir()
    const base = { conversationId: "c1", workspacePaths: [r.root], cwd: r.root }
    const agy = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH })
    agy.handle("post-read", {
      ...base,
      toolCall: { name: "run_command", args: { CommandLine: "cat src/index.ts", Cwd: join(r.root, "packages/web") } },
    })
    const text = agy.handle("pre-invocation", base)
    expect(text).toContain("rec-web  [accepted]")
    expect(text).toContain("packages/web/src/index.ts")
    expect(text).not.toContain("rec-root")
  })

  it("a shell write in the repo Cwd names is checked, though the workspace cwd is another repo", () => {
    const home = makeRepo()
    const other = makeRepo()
    cleanups.push(home.cleanup, other.cleanup)
    other.write("docs/chochin/adr/rec-o.md", record({ title: "Rec O", scope: ["src/**"] })).write("src/a.ts", "a\n").commit()
    const dir = stateDir()
    const base = { conversationId: "c1", workspacePaths: [home.root, other.root], cwd: home.root }
    const call = { ...base, toolCall: { id: "t1", name: "run_command", args: { CommandLine: "sed -i '' s/a/b/ src/a.ts", Cwd: other.root } } }
    pastClockSlack()
    new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("pre-shell", call)
    other.write("src/a.ts", "b\n")
    new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("post-read", call)
    const text = new AgyAdapter({ stateDir: dir, bundle: BUNDLE_PATH }).handle("pre-invocation", base)
    expect(text).toContain("src/a.ts changed while your shell command ran")
    expect(text).toContain("rec-o  [accepted]")
  })
})

describe("expansion and output parsing", () => {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-expand-")))
  mkdirSync(join(dir, "src/sub"), { recursive: true })
  for (const f of ["src/a.ts", "src/b.ts", "src/c.js", "src/.hidden.ts", "src/sub/d.ts"]) writeFileSync(join(dir, f), "x\n")
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  const rel = (paths: string[]): string[] => paths.map((p) => p.slice(dir.length + 1).replaceAll("\\", "/"))

  it("expands brace lists, nested and repeated, but not sequences", () => {
    expect(expandBraces("src/{a,b}.ts")).toEqual(["src/a.ts", "src/b.ts"])
    expect(expandBraces("{src,lib}/{a,b}")).toEqual(["src/a", "src/b", "lib/a", "lib/b"])
    expect(expandBraces("x{a,{b,c}}")).toEqual(["xa", "xb", "xc"])
    expect(expandBraces("{1..3}")).toEqual(["{1..3}"])
    expect(expandBraces("plain")).toEqual(["plain"])
  })

  it("expands globs per segment, skips dot files unless asked, and passes a pattern that matches nothing as written", () => {
    expect(rel(expandGlob("src/*.ts", dir))).toEqual(["src/a.ts", "src/b.ts"])
    expect(rel(expandGlob("src/?.[jt]s", dir))).toEqual(["src/a.ts", "src/b.ts", "src/c.js"])
    expect(rel(expandGlob("src/[!a].ts", dir))).toEqual(["src/b.ts"])
    expect(rel(expandGlob("*/sub/*.ts", dir))).toEqual(["src/sub/d.ts"])
    expect(rel(expandGlob("src/.*.ts", dir))).toEqual(["src/.hidden.ts"])
    expect(rel(expandGlob(join(dir, "src/*.js").replaceAll("\\", "/"), "/"))).toEqual(["src/c.js"])
    // As bash without nullglob: the word itself, which the caller keeps only if it names a file.
    expect(expandGlob("src/*.py", dir)).toEqual([join(dir, "src/*.py")])
    expect(expandGlob("nope/*/x.ts", dir)).toEqual([join(dir, "nope/*/x.ts")])
  })

  it("`**/` spans zero or more directories with globstar (zsh), and is `*` without it (bash)", () => {
    mkdirSync(join(dir, "src/sub/deep"), { recursive: true })
    mkdirSync(join(dir, "src/.git/x"), { recursive: true })
    mkdirSync(join(dir, "src/node_modules/pkg"), { recursive: true })
    writeFileSync(join(dir, "src/sub/deep/e.ts"), "x\n")
    writeFileSync(join(dir, "src/.git/x/f.ts"), "x\n")
    writeFileSync(join(dir, "src/node_modules/pkg/g.ts"), "x\n")
    expect(rel(expandGlob("src/**/*.ts", dir, { globstar: true }))).toEqual([
      "src/a.ts",
      "src/b.ts",
      "src/sub/d.ts",
      "src/sub/deep/e.ts",
    ])
    expect(rel(expandGlob("src/**/*.ts", dir))).toEqual(["src/sub/d.ts"])
    // A last `**` is `*` in both.
    expect(rel(expandGlob("src/sub/**", dir, { globstar: true }))).toEqual(["src/sub/d.ts", "src/sub/deep"])
  })

  it("Claude Code's adapter takes globstar from SHELL; the parser alone never reads it", () => {
    expect(shellGlobstar("/bin/zsh")).toBe(true)
    expect(shellGlobstar("/usr/local/bin/zsh")).toBe(true)
    expect(shellGlobstar("/bin/bash")).toBe(false)
    expect(shellGlobstar("")).toBe(false)
    expect(shellGlobstar(undefined)).toBe(false)
  })

  it("AgyAdapter passes globstar from env.SHELL (zsh vs bash)", () => {
    const r = repo()
    r.write("src/top.ts", "x\n")
    r.write("docs/chochin/adr/top.md", record({ title: "Top", scope: ["src/top.ts"] }))
    const runWithShell = (shell: string): string => {
      const stateDir = mkdtempSync(join(tmpdir(), "chochin-agy-shell-"))
      cleanups.push(() => rmSync(stateDir, { recursive: true, force: true }))
      const agy = new AgyAdapter({ stateDir, bundle: BUNDLE_PATH, env: { SHELL: shell } })
      const base = { conversationId: "c-glob", workspacePaths: [r.root], cwd: r.root }
      agy.handle("post-read", {
        ...base,
        toolCall: { id: "s1", name: "run_command", args: { CommandLine: "cat src/**/*.ts" } },
      })
      return agy.handle("pre-invocation", base)
    }
    expect(runWithShell("/bin/zsh")).toContain("top")
    expect(runWithShell("/bin/bash")).toBe("{}")
  })

  it("takes git patch headers: prefixed, unprefixed, quoted; not deletions", () => {
    const patch = [
      "diff --git a/src/a.ts b/src/a.ts",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "+++ src/b.ts",
      '+++ "b/src/c.js"',
      "--- a/src/gone.ts",
      "+++ /dev/null",
    ].join("\n")
    expect(rel(diffHeaderFiles(patch, dir, dir))).toEqual(["src/a.ts", "src/b.ts", "src/c.js"])
  })

  it("resolves `git -C` arguments and `<rev>:<path>` (root-relative; `./` relative to -C)", () => {
    const parse = (cmd: string): string[] => rel(parseShellCommand(cmd, dir, { findRoot: () => null }).files)
    writeFileSync(join(dir, "show"), "a file named like the subcommand\n")
    expect(parse("git -C src diff HEAD -- a.ts")).toEqual(["src/a.ts"])
    expect(parse("git -C src show HEAD:./a.ts")).toEqual(["src/a.ts"])
    expect(parse("git cat-file -p :0:src/b.ts")).toEqual(["src/b.ts"])
    // The subcommand itself is not an argument; `HEAD:` and `:/message` name no path.
    expect(parse("git show HEAD: :/fix")).toEqual([])
  })
})
