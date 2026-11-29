// @ts-check
import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { run } from "../src/cli.mjs"
import { CONFIG_TEMPLATE, init, vendor } from "../src/init.mjs"
import { lint } from "../src/lint.mjs"

/** @type {string[]} */
const dirs = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

function tempDir() {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-init-")))
  dirs.push(dir)
  return dir
}

function gitRepo() {
  const root = tempDir()
  execFileSync("git", ["init", "-q"], { cwd: root })
  return root
}

/** @param {string} version */
function fakeBundle(version) {
  const path = join(tempDir(), "chochin.mjs")
  writeFileSync(path, `#!/usr/bin/env node\n// chochin ${version}\nconsole.log("chochin")\n`)
  return path
}

const NUDGE = 'node "${CLAUDE_PROJECT_DIR}/tools/chochin.mjs" hook nudge'

/** @param {string} root @param {string} file */
const read = (root, file) => readFileSync(join(root, file), "utf8")

describe("init", () => {
  it("sets a repo up so lint passes straight away", () => {
    const root = gitRepo()
    const out = init(root, fakeBundle("1.2.3"))
    expect(out.slice(0, 4)).toEqual([
      "  wrote .chochin.yaml",
      "  wrote docs/adr/tags.yaml",
      "  updated .claude/settings.json (Bash(chochin:*) allowed, install nudge added)",
      "  wrote tools/chochin.mjs (chochin 1.2.3) for CI and plain terminals",
    ])
    expect(read(root, ".chochin.yaml")).toBe(CONFIG_TEMPLATE)
    expect(read(root, "tools/chochin.mjs")).toContain("// chochin 1.2.3")
    expect(lint(root).errors).toEqual([])
    expect(out).toContain("chochin lint passes.")
  })

  it("reports what lint finds, by folder, so fixtures can be skipped before an agent hits them", () => {
    const root = gitRepo()
    mkdirSync(join(root, "test"))
    writeFileSync(join(root, "test/a.test.ts"), "// ADR ghost: one\n// ADR ghost: two\n// ADR ghost: three\n// ADR ghost: four\n")
    mkdirSync(join(root, "src"))
    writeFileSync(join(root, "src/a.ts"), "// ADR real-one: why\n")
    execFileSync("git", ["add", "."], { cwd: root })
    const out = init(root, fakeBundle("1.2.3"))
    expect(out.slice(5, 9)).toEqual([
      "chochin lint finds 5 error(s), and the Stop hook blocks agents until they're fixed:",
      "  src/a.ts:1: marker names no record: real-one",
      "  test/  4 errors, such as test/a.test.ts:1: marker names no record: ghost",
      "Markers in fixtures or generated code: list their folders in .chochin.yaml, as in skip: [test/, generated/]. Then run chochin lint again.",
    ])
  })

  it("points record errors at the skill, not at skip:", () => {
    const root = gitRepo()
    mkdirSync(join(root, "docs/adr"), { recursive: true })
    writeFileSync(join(root, "docs/adr/tags.yaml"), "api:\n  covers: endpoints\n  keywords: [endpoint]\n")
    writeFileSync(join(root, "docs/adr/a.md"), "---\nstatus: accepted\n---\n\n# A\n")
    const out = init(root, fakeBundle("1.2.3"))
    expect(out).toContain("Errors in the records themselves are fixed through the chochin:maintaining-decisions skill.")
    expect(out.some((l) => l.startsWith("Markers in fixtures"))).toBe(false)
  })

  it("changes nothing when run again", () => {
    const root = gitRepo()
    const bundle = fakeBundle("1.2.3")
    init(root, bundle)
    const before = [".chochin.yaml", "docs/adr/tags.yaml", ".claude/settings.json", "tools/chochin.mjs"].map((f) => read(root, f))
    expect(init(root, bundle).slice(0, 4).every((line) => line.startsWith("  kept "))).toBe(true)
    expect([".chochin.yaml", "docs/adr/tags.yaml", ".claude/settings.json", "tools/chochin.mjs"].map((f) => read(root, f))).toEqual(before)
  })

  it("allows chochin commands and adds the install nudge to existing settings, and enables no plugin there", () => {
    const root = gitRepo()
    mkdirSync(join(root, ".claude"))
    const other = { hooks: [{ type: "command", command: "echo hi" }] }
    writeFileSync(join(root, ".claude/settings.json"), JSON.stringify({ permissions: { allow: ["Bash(ls:*)"] }, hooks: { SessionStart: [other] } }))
    init(root, fakeBundle("1.2.3"))
    expect(JSON.parse(read(root, ".claude/settings.json"))).toEqual({
      permissions: { allow: ["Bash(ls:*)", "Bash(chochin:*)"] },
      hooks: { SessionStart: [other, { hooks: [{ type: "command", command: NUDGE, timeout: 10 }] }] },
    })
  })

  it("stops on settings that aren't JSON, leaving them alone", () => {
    const root = gitRepo()
    mkdirSync(join(root, ".claude"))
    writeFileSync(join(root, ".claude/settings.json"), "{ not json")
    expect(() => init(root, fakeBundle("1.2.3"))).toThrow(".claude/settings.json isn't valid JSON")
    expect(read(root, ".claude/settings.json")).toBe("{ not json")
  })

  it("puts tags.yaml where an existing config keeps the records", () => {
    const root = gitRepo()
    writeFileSync(join(root, ".chochin.yaml"), "records: decisions\n")
    init(root, fakeBundle("1.2.3"))
    expect(existsSync(join(root, "decisions/tags.yaml"))).toBe(true)
  })

  it("runs only inside a git repo", () => {
    /** @type {string[]} */
    const err = []
    expect(run(["init"], { cwd: tempDir(), out: () => {}, err: (l) => err.push(l) })).toBe(1)
    expect(err.join("\n")).toBe("chochin init runs inside a git repo")
  })
})

/** @param {string[]} argv @param {string} cwd */
function cli(argv, cwd) {
  /** @type {string[]} */
  const out = []
  /** @type {string[]} */
  const err = []
  const code = run(argv, { cwd, out: (l) => out.push(l), err: (l) => err.push(l) })
  return { code, out, err }
}

/** A context folder: itself a git repo, holding product repos under repos/. */
function contextRepo() {
  const root = gitRepo()
  for (const name of ["repos/billing", "repos/cms"]) {
    mkdirSync(join(root, name), { recursive: true })
    execFileSync("git", ["init", "-q"], { cwd: join(root, name) })
  }
  writeFileSync(join(root, "repos/cms/.chochin.yaml"), "")
  return root
}

describe("repos", () => {
  it("lists the repos below, then this folder's own, each marked by whether it uses chochin", () => {
    const root = contextRepo()
    expect(cli(["repos"], root).out).toEqual([
      "1. repos/billing  not set up",
      "2. repos/cms      uses chochin",
      "3. .              not set up  (this folder's repo)",
    ])
  })

  it("looks two levels down, past dot-folders and node_modules, and not inside a repo it found", () => {
    const root = tempDir()
    for (const name of ["a", "b/c", "b/d/e", ".hidden/f", "node_modules/g", "a/inner"]) {
      mkdirSync(join(root, name), { recursive: true })
      execFileSync("git", ["init", "-q"], { cwd: join(root, name) })
    }
    expect(cli(["repos"], root).out).toEqual(["1. a    not set up", "2. b/c  not set up"])
  })

  it("lists only the repo holding a plain repo's subfolder", () => {
    const root = gitRepo()
    mkdirSync(join(root, "src"))
    expect(cli(["repos"], join(root, "src")).out).toEqual(["1. ..  not set up  (this folder's repo)"])
  })

  it("says so when there's no git repo", () => {
    const { code, err } = cli(["repos"], tempDir())
    expect(code).toBe(1)
    expect(err).toEqual(["No git repo in this folder or the two levels below it"])
  })
})

describe("init with folders", () => {
  it("sets up each folder's repo, and says what follows once", () => {
    const root = contextRepo()
    const { code, out } = cli(["init", "repos/billing", "repos/cms"], root)
    expect(code).toBe(0)
    expect(out.filter((l) => l.startsWith("Setting up chochin in "))).toEqual([
      `Setting up chochin in ${join(root, "repos/billing")}:`,
      `Setting up chochin in ${join(root, "repos/cms")}:`,
    ])
    expect(out.filter((l) => l === "Next:")).toHaveLength(1)
    expect(existsSync(join(root, "repos/billing/tools/chochin.mjs"))).toBe(true)
    expect(existsSync(join(root, ".chochin.yaml"))).toBe(false)
  })

  it("gives the folder only its session settings, the nudge running a repo it set up", () => {
    const root = contextRepo()
    const { out } = cli(["init", "repos/billing", "repos/cms"], root)
    expect(out).toContain(`Sessions started in ${root}:`)
    expect(out).toContain("  updated .claude/settings.json (Bash(chochin:*) allowed, install nudge added)")
    const settings = JSON.parse(read(root, ".claude/settings.json"))
    expect(settings.permissions.allow).toEqual(["Bash(chochin:*)"])
    expect(settings.hooks.SessionStart).toEqual([
      {
        hooks: [
          {
            type: "command",
            command: '[ ! -f "${CLAUDE_PROJECT_DIR}/repos/billing/tools/chochin.mjs" ] || node "${CLAUDE_PROJECT_DIR}/repos/billing/tools/chochin.mjs" hook nudge',
            timeout: 10,
          },
        ],
      },
    ])
    expect(existsSync(join(root, "tools/chochin.mjs"))).toBe(false)
  })

  it.skipIf(process.platform === "win32")("gives a folder a nudge that says nothing when the repo's copy is missing", () => {
    const root = contextRepo()
    cli(["init", "repos/cms"], root)
    const { command } = JSON.parse(read(root, ".claude/settings.json")).hooks.SessionStart[0].hooks[0]
    rmSync(join(root, "repos/cms/tools"), { recursive: true })
    const out = execFileSync("sh", ["-c", command], { input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root } })
    expect(out).toBe("")
  })

  it.skipIf(process.platform === "win32")("quotes a repo's directory name so the folder's nudge never runs it as shell", () => {
    const root = gitRepo()
    const name = 'a"b$(touch pwned)`touch pwned`'
    mkdirSync(join(root, name))
    execFileSync("git", ["init", "-q"], { cwd: join(root, name) })
    expect(cli(["init", name], root).code).toBe(0)
    writeFileSync(join(root, name, "tools/chochin.mjs"), 'console.log("ran")\n')
    const { command } = JSON.parse(read(root, ".claude/settings.json")).hooks.SessionStart[0].hooks[0]
    const out = execFileSync("sh", ["-c", command], { cwd: root, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root } })
    expect(out).toBe("ran\n")
    expect(existsSync(join(root, "pwned"))).toBe(false)
  })

  it("points the folder's nudge at a repo it sets up now, when run again", () => {
    const root = contextRepo()
    cli(["init", "repos/billing"], root)
    expect(cli(["init", "repos/cms"], root).out).toContain(
      "  updated .claude/settings.json (install nudge now runs repos/cms/tools/chochin.mjs)",
    )
    expect(JSON.parse(read(root, ".claude/settings.json")).hooks.SessionStart).toHaveLength(1)
  })

  it("leaves the folder's settings to the repo's own when the folder's repo is picked too", () => {
    const root = contextRepo()
    const { out } = cli(["init", ".", "repos/cms"], root)
    expect(out.some((l) => l.startsWith("Sessions started in "))).toBe(false)
    expect(JSON.parse(read(root, ".claude/settings.json")).hooks.SessionStart[0].hooks[0].command).toBe(NUDGE)
  })

  it("touches no folder settings when set up from inside the repo", () => {
    const root = gitRepo()
    mkdirSync(join(root, "src"))
    const { out } = cli(["init"], join(root, "src"))
    expect(out.some((l) => l.startsWith("Sessions started in "))).toBe(false)
  })

  it("sets a repo up once when two folders are in it", () => {
    const root = gitRepo()
    mkdirSync(join(root, "src"))
    const { out } = cli(["init", ".", "src"], root)
    expect(out.filter((l) => l.startsWith("Setting up chochin in "))).toHaveLength(1)
  })

  it("writes nothing when any folder is outside a git repo", () => {
    const root = contextRepo()
    const outside = tempDir()
    const { code, err } = cli(["init", "repos/billing", outside], root)
    expect(code).toBe(1)
    expect(err).toEqual([`Not inside a git repo, so nothing was set up: ${outside}`])
    expect(existsSync(join(root, "repos/billing/.chochin.yaml"))).toBe(false)
  })
})

describe("vendor", () => {
  it("replaces an older copy and says which versions", () => {
    const root = gitRepo()
    init(root, fakeBundle("1.0.0"))
    expect(vendor(root, fakeBundle("1.1.0"))).toBe("updated tools/chochin.mjs: chochin 1.0.0 → 1.1.0")
    expect(read(root, "tools/chochin.mjs")).toContain("// chochin 1.1.0")
  })

  it("leaves a current copy alone", () => {
    const root = gitRepo()
    const bundle = fakeBundle("1.0.0")
    init(root, bundle)
    expect(vendor(root, bundle)).toBe("tools/chochin.mjs is already chochin 1.0.0")
  })
})
