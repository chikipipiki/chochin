import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { run } from "../../src/cli/index.ts"
import { CONFIG_TEMPLATE, NEXT_STEPS, init } from "../../src/cli/init.ts"
import { readConfig } from "../../src/core/config.ts"
import { lint } from "../../src/records/lint.ts"

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

function tempDir(): string {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-init-")))
  dirs.push(dir)
  return dir
}

function gitRepo(): string {
  const root = tempDir()
  execFileSync("git", ["init", "-q"], { cwd: root })
  return root
}

const read = (root: string, file: string): string => readFileSync(join(root, file), "utf8")

describe("init", () => {
  it("sets a repo up (harness-neutral) with only .chochin.yaml and tags.yaml so lint passes straight away", () => {
    const root = gitRepo()
    const out = init(root)
    expect(out.slice(0, 2)).toEqual(["  wrote .chochin.yaml", "  wrote docs/chochin/tags.yaml"])
    expect(read(root, ".chochin.yaml")).toBe(CONFIG_TEMPLATE)
    expect(existsSync(join(root, "docs/chochin/tags.yaml"))).toBe(true)
    expect(existsSync(join(root, ".claude/settings.json"))).toBe(false)
    expect(existsSync(join(root, "tools/chochin.mjs"))).toBe(false)
    expect(lint(root).errors).toEqual([])
    expect(out).toContain("chochin lint passes.")
  })

  it("lists every optional setting commented out, briefing defaults included", () => {
    expect(CONFIG_TEMPLATE).toContain("\n# briefing:\n#   broad-files: 30 ")
    expect(CONFIG_TEMPLATE).toContain("\n#   broad-on-read: all ")
    const root = gitRepo()
    const block = CONFIG_TEMPLATE.split("\n").filter((l) => /^# (briefing:|  broad-files:|  broad-on-read:)/.test(l))
    writeFileSync(join(root, ".chochin.yaml"), block.map((l) => l.slice(2)).join("\n"))
    expect(readConfig(root)).toMatchObject({ config: { briefing: { broadFiles: 30, broadOnRead: "all" } }, errors: [] })
  })

  it("reports what lint finds, by folder, so fixtures can be skipped before an agent hits them", () => {
    const root = gitRepo()
    mkdirSync(join(root, "test"))
    writeFileSync(
      join(root, "test/a.test.ts"),
      "// ADR ghost: one\n// ADR ghost: two\n// ADR ghost: three\n// ADR ghost: four\n",
    )
    mkdirSync(join(root, "src"))
    writeFileSync(join(root, "src/a.ts"), "// ADR real-one: why\n")
    execFileSync("git", ["add", "."], { cwd: root })
    const out = init(root)
    expect(out.slice(3, 7)).toEqual([
      "chochin lint finds 5 error(s), and the Stop hook blocks agents until they're fixed:",
      "  src/a.ts:1: marker names no record: real-one",
      "  test/  4 errors, such as test/a.test.ts:1: marker names no record: ghost",
      "Markers in fixtures or generated code: list their folders in .chochin.yaml, as in skip: [test/, generated/]. Then run chochin lint again.",
    ])
  })

  it("points record errors at the maintain skill, not at skip:", () => {
    const root = gitRepo()
    mkdirSync(join(root, "docs/chochin/adr"), { recursive: true })
    writeFileSync(join(root, "docs/chochin/tags.yaml"), "api:\n  covers: endpoints\n  keywords: [endpoint]\n")
    writeFileSync(join(root, "docs/chochin/adr/a.md"), "---\nstatus: accepted\n---\n\n# A\n")
    const out = init(root)
    expect(out).toContain("Errors in the records themselves are fixed through the maintain skill.")
    expect(out.some((l) => l.startsWith("Markers in fixtures"))).toBe(false)
  })

  it("changes nothing when run again", () => {
    const root = gitRepo()
    init(root)
    const before = [".chochin.yaml", "docs/chochin/tags.yaml"].map((f) => read(root, f))
    expect(init(root).slice(0, 2)).toEqual([
      "  kept .chochin.yaml (exists)",
      "  kept docs/chochin/tags.yaml (exists)",
    ])
    expect([".chochin.yaml", "docs/chochin/tags.yaml"].map((f) => read(root, f))).toEqual(before)
  })

  it("puts tags.yaml where an existing config keeps the records", () => {
    const root = gitRepo()
    writeFileSync(join(root, ".chochin.yaml"), "records: decisions\n")
    init(root)
    expect(existsSync(join(root, "decisions/tags.yaml"))).toBe(true)
    expect(existsSync(join(root, "docs/chochin/tags.yaml"))).toBe(false)
  })

  it("runs only inside a git repo", () => {
    const err: string[] = []
    expect(run(["init"], { cwd: tempDir(), out: () => {}, err: (l) => err.push(l) })).toBe(1)
    expect(err.join("\n")).toBe("chochin init runs inside a git repo")
  })

  it("prints updated NEXT_STEPS with Claude Code, Antigravity (agy), and npx chochin lint --base", () => {
    const root = gitRepo()
    const { code, out } = cli(["init"], root)
    expect(code).toBe(0)
    const text = out.join("\n")
    expect(text).toContain("Next:")
    expect(text).toContain("Claude Code: claude plugin marketplace add")
    expect(text).toContain(
      "Antigravity (agy): agy plugin install https://github.com/chikipipiki/chochin/tree/main/plugins/chochin",
    )
    expect(text).toContain("https://github.com/chikipipiki/chochin#installation")
    expect(text).not.toContain(".agents/plugins.json")
    expect(text).toContain("npx chochin lint --base origin/<base branch>")
    expect(text).toContain("--base origin/${{ github.base_ref || github.event.repository.default_branch }}")
    for (const line of NEXT_STEPS) expect(out).toContain(line)
  })
})

function cli(argv: readonly string[], cwd: string): { code: number; out: string[]; err: string[] } {
  const out: string[] = []
  const err: string[] = []
  const code = run(argv, { cwd, out: (l) => out.push(l), err: (l) => err.push(l) })
  return { code, out, err }
}

/** A context folder: itself a git repo, holding sub-repos under repos/. */
function contextRepo(): string {
  const root = gitRepo()
  for (const name of ["repos/billing", "repos/web"]) {
    mkdirSync(join(root, name), { recursive: true })
    execFileSync("git", ["init", "-q"], { cwd: join(root, name) })
  }
  writeFileSync(join(root, "repos/web/.chochin.yaml"), "")
  return root
}

describe("repos", () => {
  it("lists the repos below, then this folder's own, each marked by whether it uses chochin", () => {
    const root = contextRepo()
    expect(cli(["repos"], root).out).toEqual([
      "1. repos/billing  not set up",
      "2. repos/web      uses chochin",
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
  it("sets up each folder's repo without touching harness settings, and says what follows once", () => {
    const root = contextRepo()
    const { code, out } = cli(["init", "repos/billing", "repos/web"], root)
    expect(code).toBe(0)
    expect(out.filter((l) => l.startsWith("Setting up chochin in "))).toEqual([
      `Setting up chochin in ${join(root, "repos/billing")}:`,
      `Setting up chochin in ${join(root, "repos/web")}:`,
    ])
    expect(out.filter((l) => l === "Next:")).toHaveLength(1)
    expect(existsSync(join(root, "repos/billing/.chochin.yaml"))).toBe(true)
    expect(existsSync(join(root, "repos/billing/docs/chochin/tags.yaml"))).toBe(true)
    expect(existsSync(join(root, "repos/web/docs/chochin/tags.yaml"))).toBe(true)
    expect(existsSync(join(root, ".chochin.yaml"))).toBe(false)
    expect(existsSync(join(root, ".claude/settings.json"))).toBe(false)
    expect(existsSync(join(root, "repos/billing/tools/chochin.mjs"))).toBe(false)
  })

  it("sets up the holding repo when run from inside a subfolder", () => {
    const root = gitRepo()
    mkdirSync(join(root, "src"))
    const { code } = cli(["init"], join(root, "src"))
    expect(code).toBe(0)
    expect(existsSync(join(root, ".chochin.yaml"))).toBe(true)
    expect(existsSync(join(root, "docs/chochin/tags.yaml"))).toBe(true)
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
