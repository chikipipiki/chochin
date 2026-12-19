import { execFileSync, spawnSync, type SpawnSyncReturns } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { run } from "../src/cli/index.ts"

export const PLUGIN_DIR = fileURLToPath(new URL("../plugins/chochin", import.meta.url))
export const BUNDLE_PATH = join(PLUGIN_DIR, "lib/chochin.mjs")

const GIT_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
}

export const TAGS = `# vocabulary
access-control:
  covers: who may do what
  keywords: [acl, jwt]
api:
  covers: HTTP surfaces
  keywords: [endpoint, route]
auth:
  covers: who the caller is
  keywords: [jwt, token, client-key]
batching:
  covers: background jobs
  keywords: [batch, export]
`

export interface RecordOptions {
  status?: string
  date?: string
  tags?: string[]
  scope?: string[] | null
  exemplars?: string
  supersedes?: string[]
  supersededBy?: string | null
  extraFm?: string
  title?: string
  decision?: string
  body?: string
}

export function record(o: RecordOptions = {}): string {
  const s = o.status ?? "accepted"
  const fm = [`status: ${s}`, `date: ${o.date ?? "2026-10-01"}`, `tags: [${(o.tags ?? ["api"]).join(", ")}]`]
  const scope = o.scope === undefined ? (s === "undecided" ? null : ["src/**"]) : o.scope
  if (scope) fm.push(`scope: [${scope.map((g) => JSON.stringify(g)).join(", ")}]`)
  if (o.exemplars) fm.push(o.exemplars)
  if (o.supersedes) fm.push(`supersedes: [${o.supersedes.join(", ")}]`)
  if (o.supersededBy !== undefined) fm.push(`superseded-by: ${o.supersededBy ?? "null"}`)
  if (o.extraFm) fm.push(o.extraFm)
  const body =
    o.body ??
    (s === "undecided"
      ? "## Context\n\nAn open question. More.\n\n## Options\n\nA or B.\n\n## Current state\n\nA for now.\n"
      : `## Context\n\nSome forces.\n\n## Decision\n\n${o.decision ?? "Do the thing. Then more."}\n\n## Why\n\nBecause.\n\n## Consequences\n\nSome.\n\n## Reuse\n\nThe thing.\n`)
  return `---\n${fm.join("\n")}\n---\n\n# ${o.title ?? "A title"}\n\n${body}`
}

export interface CliResult {
  code: number
  out: string
  err: string
}

export interface RepoFixture {
  root: string
  git(...args: string[]): string
  write(path: string, content: string | Buffer): RepoFixture
  read(path: string): string
  remove(path: string): void
  commit(message?: string): RepoFixture
  cli(...argv: string[]): CliResult
  cleanup(): void
}

/** A temp ADR repo (.chochin.yaml turning the comment check on, with a rule) with a tags file and one source file, committed. */
/**
 * Waits past the shell-change check's clock slack (20 ms), so files a test wrote just before a pre-shell hook count as
 * written before the command; a real hook process takes longer than that to start.
 */
export function pastClockSlack(ms = 30): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

export function makeRepo(): RepoFixture {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-")))
  let lastWrite = 0
  const repo: RepoFixture = {
    root,
    git: (...args: string[]) => execFileSync("git", args, { cwd: root, env: GIT_ENV, encoding: "utf8" }),
    write(path: string, content: string | Buffer) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), content)
      lastWrite = Date.now()
      return repo
    },
    read: (path: string) => readFileSync(join(root, path), "utf8"),
    remove: (path: string) => rmSync(join(root, path)),
    commit(message = "c") {
      repo.git("add", "-A")
      repo.git("-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", message)
      // WHY: a committed setup is history, so a pre-shell hook right after it must not see these files as changed.
      const left = lastWrite + 30 - Date.now()
      if (left > 0) pastClockSlack(left)
      return repo
    },
    cli(...argv: string[]) {
      const out: string[] = []
      const err: string[] = []
      const code = run(argv, {
        cwd: root,
        out: (l) => out.push(l),
        err: (l) => err.push(l),
        today: new Date(2026, 9, 2),
      })
      return { code, out: out.join("\n"), err: err.join("\n") }
    },
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  }
  repo.git("init", "-q", "-b", "main")
  repo.write(".chochin.yaml", "comments:\n  rule: RULES.md\n")
  repo.write("RULES.md", "# Rules\n")
  repo.write("docs/chochin/tags.yaml", TAGS)
  repo.write("src/service.cs", "class Service {\n  void DeleteAsync() {}\n}\n")
  repo.write(".gitignore", "ignored/\n")
  return repo.commit("init")
}

export interface RunBundleOptions {
  cwd?: string
  input?: string
  env?: NodeJS.ProcessEnv
}

export function runBundle(args: readonly string[], opts: RunBundleOptions = {}): SpawnSyncReturns<string> {
  return spawnSync("node", [BUNDLE_PATH, ...args], {
    cwd: opts.cwd,
    input: opts.input,
    env: opts.env,
    encoding: "utf8",
  })
}
