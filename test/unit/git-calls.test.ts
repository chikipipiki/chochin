// The git calls hooks make: never a repo's core.fsmonitor, no git before a shell command and no optional locks after
// it, and one file listing per repo for all the background commands a Stop compares.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ClaudeAdapter, type ClaudeHookInput } from "../../src/hooks/adapters/claude.ts"
import { makeRepo, pastClockSlack, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

function tempDir(prefix = "chochin-state-"): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

type Event = "pre-shell" | "post-read" | "pre-edit" | "stop"

class Session {
  readonly dir = tempDir()
  constructor(readonly r: RepoFixture) {}

  run(event: Event, input: ClaudeHookInput): string {
    if (event === "pre-shell") pastClockSlack()
    return new ClaudeAdapter({ stateDir: this.dir }).handle(event, input)
  }

  private base(): ClaudeHookInput {
    return { session_id: "s1", cwd: this.r.root }
  }

  foreground(command: string, id: string, act: () => void = () => {}): void {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command } }
    this.run("pre-shell", call)
    act()
    this.run("post-read", call)
  }

  background(command: string, id: string, taskId: string, act: () => void = () => {}): void {
    const call = { ...this.base(), tool_name: "Bash", tool_use_id: id, tool_input: { command, run_in_background: true } }
    this.run("pre-shell", call)
    act()
    this.run("post-read", { ...call, tool_response: { stdout: "", backgroundTaskId: taskId } })
  }

  read(file: string): void {
    this.run("post-read", { ...this.base(), tool_name: "Read", tool_input: { file_path: join(this.r.root, file) } })
  }

  edit(file: string, tool = "Edit"): void {
    this.run("pre-edit", { ...this.base(), tool_name: tool, tool_input: { file_path: join(this.r.root, file) } })
  }

  stop(tasks: unknown[]): string {
    return this.run("stop", { session_id: "s1", cwd: this.r.root, stop_hook_active: false, background_tasks: tasks })
  }
}

/** Runs `fn` with a `git` on PATH that logs its arguments, one call per line; returns the lines. */
function loggingGit(fn: () => void): string[] {
  const bin = tempDir("chochin-bin-")
  const log = join(bin, "log")
  const realGit = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim()
  writeFileSync(join(bin, "git"), `#!/bin/sh\necho "$*" >> '${log}'\nexec '${realGit}' "$@"\n`)
  chmodSync(join(bin, "git"), 0o755)
  const path = process.env.PATH
  process.env.PATH = `${bin}${delimiter}${path ?? ""}`
  try {
    fn()
  } finally {
    process.env.PATH = path
  }
  return existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []
}

describe("hooks never run the repo's core.fsmonitor", () => {
  it("pre-shell, post-shell, post-read and Stop leave the fsmonitor command unrun", () => {
    const r = repo().write("docs/chochin/adr/a.md", record({ title: "Decision A" })).commit()
    const marker = join(tempDir("chochin-pwn-"), "pwned")
    r.git("config", "core.fsmonitor", `touch '${marker}'; false`)
    r.write("src/dirty.ts", "x\n")
    expect(existsSync(marker)).toBe(false)

    const s = new Session(r)
    s.foreground(`cat ${join(r.root, "src/service.cs")}`, "tu-1", () => r.write("src/new.ts", "y\n"))
    s.read("src/service.cs")
    s.edit("src/own.ts", "Write")
    r.write("src/own.ts", "// one\n// two\n// three\nz()\n")
    s.background("gen", "tu-2", "bg1", () => r.write("src/gen.ts", "g\n"))
    s.stop([])
    expect(existsSync(marker)).toBe(false)
  })
})

describe("Stop's comment diff runs no textconv driver", () => {
  it.skipIf(process.platform === "win32")("a repo's diff textconv command stays unrun, and the comment is still flagged", () => {
    const r = repo().write("src/own.ts", "z()\n").commit()
    const marker = join(tempDir("chochin-pwn-"), "pwned")
    r.git("config", "diff.x.textconv", `sh -c 'touch "${marker}"; cat "$1"' --`)
    writeFileSync(join(r.root, ".git/info/attributes"), "* diff=x\n")
    const s = new Session(r)
    s.edit("src/own.ts", "Write")
    r.write("src/own.ts", "// one\n// two\n// three\nz()\n")
    let stop = ""
    const calls = loggingGit(() => {
      stop = s.stop([])
    })
    expect(stop).toContain("src/own.ts:1")
    expect(existsSync(marker)).toBe(false)
    expect(calls.some((l) => l.includes(" diff ") && l.includes("--no-textconv"))).toBe(true)
  })
})

describe("the shell-change check takes no git lock", () => {
  it.skipIf(process.platform === "win32")("pre-shell runs no git; post-shell lists files without optional locks", () => {
    const r = repo().commit()
    const s = new Session(r)
    const call = { session_id: "s1", cwd: r.root, tool_name: "Bash", tool_use_id: "tu-1", tool_input: { command: "gen" } }
    // Only locating the repo (rev-parse, which takes no lock); no listing before the command.
    expect(loggingGit(() => s.run("pre-shell", call)).filter((l) => !l.includes(" rev-parse --show-toplevel"))).toEqual(
      [],
    )
    r.write("src/gen.ts", "x\n")
    const calls = loggingGit(() => s.run("post-read", call))
    expect(calls.length).toBeGreaterThan(0)
    expect(calls.every((l) => l.startsWith("--no-optional-locks -c core.fsmonitor=false "))).toBe(true)
    expect(calls.some((l) => l.includes(" status"))).toBe(false)
  })
})

describe("Stop lists each repo once for all ended background commands", () => {
  it.skipIf(process.platform === "win32")("compares five ended commands with one listing", () => {
    const listings = (background: number): number => {
      const r = repo().commit()
      const s = new Session(r)
      for (let i = 0; i < background; i++) s.background(`gen ${i}`, `tu-${i}`, `bg${i}`)
      r.write("src/gen.ts", "x\n")
      const calls = loggingGit(() => s.stop([]))
      return calls.filter((l) => l.includes("ls-files -z --cached --others --exclude-standard")).length
    }
    // The Stop checks list files too: the ended commands add exactly one listing to theirs.
    expect(listings(5)).toBe(listings(0) + 1)
  })
})
