// @ts-check
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { run } from "../src/cli/index.mjs"

const GIT_ENV = {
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

/**
 * @param {Partial<{
 *   status: string, date: string, tags: string[], scope: string[] | null,
 *   exemplars: string, supersedes: string[], supersededBy: string | null, extraFm: string,
 *   title: string, decision: string, body: string,
 * }>} o
 */
export function record(o = {}) {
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

/** A temp ADR repo (.chochin.yaml turning the comment check on, with a rule) with a tags file and one source file, committed. */
export function makeRepo() {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-")))
  const repo = {
    root,
    /** @param {string[]} args */
    git: (...args) => execFileSync("git", args, { cwd: root, env: GIT_ENV, encoding: "utf8" }),
    /** @param {string} path @param {string | Buffer} content */
    write(path, content) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), content)
      return repo
    },
    /** @param {string} path */
    read: (path) => readFileSync(join(root, path), "utf8"),
    /** @param {string} path */
    remove: (path) => rmSync(join(root, path)),
    /** @param {string} [message] */
    commit(message = "c") {
      repo.git("add", "-A")
      repo.git("-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", message)
      return repo
    },
    /** @param {...string} argv */
    cli(...argv) {
      /** @type {string[]} */
      const out = []
      /** @type {string[]} */
      const err = []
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
