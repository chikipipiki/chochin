import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { BUNDLE_PATH, makeRepo, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "chochin-fn-order-"))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function fixture(broadOnRead?: "all" | "keywords" | "skip"): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  const modeLine = broadOnRead ? `  broad-on-read: ${broadOnRead}\n` : ""
  r.write(".chochin.yaml", `comments:\n  rule: RULES.md\nbriefing:\n  broad-files: 2\n${modeLine}`)
    .write("src/ui/narrow.ts", "const x = 1\n")
    .write("src/ui/rows.ts", "// export the rows\n")
    .write("docs/chochin/adr/narrow.md", record({ title: "Narrow", date: "2026-01-01", scope: ["src/ui/narrow.ts"] }))
    .write(
      "docs/chochin/adr/broad.md",
      record({ title: "Broad", date: "2026-03-01", scope: ["src/**"], tags: ["batching"] }),
    )
  return r.commit("fixture")
}

function postBash(r: RepoFixture, command: string, state: string): string {
  const payload = JSON.stringify({
    session_id: "fn-order",
    cwd: r.root,
    tool_name: "Bash",
    tool_input: { command },
  })
  return execFileSync("node", [BUNDLE_PATH, "hook", "post-read"], {
    input: payload,
    env: { ...process.env, CHOCHIN_STATE_DIR: state },
    encoding: "utf8",
  })
}

const context = (out: string): string =>
  out ? ((JSON.parse(out) as { hookSpecificOutput?: { additionalContext?: string } }).hookSpecificOutput
    ?.additionalContext ?? "") : ""

describe("post-read briefings (subprocess)", () => {
  it("does not brief on commands that show no content", () => {
    const r = fixture()
    const state = tempDir()
    expect(postBash(r, "ls -la src/ui/narrow.ts && git diff --stat src/ui/narrow.ts", state)).toBe("")
    expect(postBash(r, "grep -l x src/ui/narrow.ts", state)).toBe("")
    expect(context(postBash(r, "cat src/ui/narrow.ts", state))).toContain("narrow  [accepted]  Narrow")
  })

  it("briefs a broad record on read by default (broad-on-read: all)", () => {
    const r = fixture()
    const state = tempDir()
    const out = context(postBash(r, "cat src/ui/rows.ts", state))
    expect(out).toContain("broad  [accepted]  Broad")
  })

  it("skips a broad record on read when broad-on-read is skip even if the file mentions a tag keyword", () => {
    const r = fixture("skip")
    const state = tempDir()
    const out = context(postBash(r, "cat src/ui/rows.ts", state))
    expect(out).toBe("")
  })

  it("briefs a broad record on read when broad-on-read is keywords and the file mentions its concern", () => {
    const r = fixture("keywords")
    const state = tempDir()
    const first = context(postBash(r, "cat src/ui/narrow.ts", state))
    expect(first).toContain("narrow  [accepted]")
    expect(first).not.toContain("broad  [accepted]")
    expect(context(postBash(r, "cat src/ui/rows.ts", state))).toContain("broad  [accepted]  Broad")
  })
})
