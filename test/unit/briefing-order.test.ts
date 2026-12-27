import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { AgyAdapter } from "../../src/hooks/adapters/agy.ts"
import { claudeContext } from "../../src/hooks/adapters/claude.ts"
import { createDefaultHookEngine } from "../../src/hooks/engine.ts"
import { FileSessionStore } from "../../src/hooks/state.ts"
import { readConfig } from "../../src/core/config.ts"
import { resetBreadthCache, scopeBreadths } from "../../src/records/breadth.ts"
import { BUNDLE_PATH, makeRepo, record, type RepoFixture } from "../fixture.ts"

const cleanups: Array<() => void> = []
let savedStateEnv: string | undefined
let state: string

beforeEach(() => {
  savedStateEnv = process.env.CHOCHIN_STATE_DIR
  state = mkdtempSync(join(tmpdir(), "chochin-order-"))
  process.env.CHOCHIN_STATE_DIR = state
  cleanups.push(() => rmSync(state, { recursive: true, force: true }))
  resetBreadthCache()
})
afterEach(() => {
  if (savedStateEnv === undefined) delete process.env.CHOCHIN_STATE_DIR
  else process.env.CHOCHIN_STATE_DIR = savedStateEnv
  cleanups.splice(0).forEach((c) => c())
})

function repo(): RepoFixture {
  const r = makeRepo()
  cleanups.push(r.cleanup)
  return r
}

/**
 * src holds 7 tracked files (service.cs, ui/f1..f5.ts, ui/narrow.ts); broad-files is 4.
 * Dates make newest-first (the old order) the reverse of specific-first.
 */
function fixture(
  narrowText = "const x = 1\n",
  broadTags = ["batching"],
  broadOnRead?: "all" | "keywords" | "skip",
): RepoFixture {
  const modeLine = broadOnRead ? `  broad-on-read: ${broadOnRead}\n` : ""
  const r = repo().write(".chochin.yaml", `comments:\n  rule: RULES.md\nbriefing:\n  broad-files: 4\n${modeLine}`)
  for (let i = 1; i <= 5; i++) r.write(`src/ui/f${i}.ts`, `// file ${i}\n`)
  r.write("src/ui/narrow.ts", narrowText)
  r.write(
    "docs/chochin/adr/narrow.md",
    record({ title: "Narrow", date: "2026-01-01", scope: ["src/ui/narrow.ts"], tags: ["api"] }),
  )
  r.write(
    "docs/chochin/adr/middle.md",
    record({ title: "Middle", date: "2026-02-01", scope: ["src/ui/f1.ts", "src/ui/f2.ts", "src/ui/narrow.ts"], tags: ["api"] }),
  )
  r.write(
    "docs/chochin/adr/broad.md",
    record({ title: "Broad", date: "2026-03-01", scope: ["src/**"], tags: broadTags }),
  )
  r.write(
    "docs/chochin/adr/open.md",
    record({ title: "Open", status: "undecided", date: "2026-04-01", scope: ["src/**"], tags: ["batching"] }),
  )
  return r.commit("fixture")
}

const engine = () => createDefaultHookEngine(new FileSessionStore(state))
const slugsIn = (text: string | null): string[] =>
  (text ?? "").split("\n").flatMap((l) => /^ {2}([a-z0-9-]+) {2}\[/.exec(l)?.[1] ?? [])

function read(r: RepoFixture, rel: string, key = "k"): string | null {
  return engine().onPostRead(
    { scope: { agentKey: key, sessionKey: key }, files: [join(r.root, rel)] },
    claudeContext(),
  )
}

function edit(r: RepoFixture, rel: string, key = "k"): string {
  return engine().onPreEdit({ scope: { agentKey: key, sessionKey: key }, files: [join(r.root, rel)] }, claudeContext())
    .reason
}

describe("specific-first briefings (I1)", () => {
  it("briefs all matching records specific-first on read by default (broad-on-read: all), leaving no edit pause", () => {
    const r = fixture()
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["open", "narrow", "middle", "broad"])
    expect(edit(r, "src/ui/narrow.ts")).toBe("")
  })

  it("drops a broad record on read when broad-on-read is skip, undecided or accepted", () => {
    const r = fixture("const x = 1\n", ["batching"], "skip")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["narrow", "middle"])
  })

  it("orders undecided, then scope matches from narrowest to broadest; a narrow undecided record needs no keyword", () => {
    const r = fixture("const x = 1\n", ["batching"], "skip")
    r.write(
      "docs/chochin/adr/ask.md",
      record({ title: "Ask", status: "undecided", date: "2026-05-01", scope: ["src/ui/narrow.ts"], tags: ["batching"] }),
    ).commit("ask")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["ask", "narrow", "middle"])
  })

  it("skips a broad record on read when broad-on-read is skip even if the file mentions a tag keyword, leaving it for the edit pause", () => {
    const r = fixture("// Export the rows\n", ["batching"], "skip")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["narrow", "middle"])
    expect(slugsIn(edit(r, "src/ui/narrow.ts"))).toEqual(["open", "broad"])
  })

  it("briefs a broad record on a read when broad-on-read is keywords and the file holds one of its tags' keywords (whole word, any case)", () => {
    const r = fixture("// Export the rows\n", ["batching"], "keywords")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["open", "narrow", "middle", "broad"])
  })

  it("does not count a keyword inside a longer word", () => {
    const r = fixture("const exporter = batcher\n", ["batching"], "keywords")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).not.toContain("broad")
  })

  it("leaves a broad record unshown after a read under skip, so the edit pause still briefs it (unfiltered, undecided first)", () => {
    const r = fixture("const x = 1\n", ["batching"], "skip")
    read(r, "src/ui/narrow.ts")
    expect(slugsIn(edit(r, "src/ui/narrow.ts"))).toEqual(["open", "broad"])
    const fresh = fixture()
    expect(slugsIn(edit(fresh, "src/ui/narrow.ts", "other"))).toEqual(["open", "narrow", "middle", "broad"])
  })

  it("always briefs a marker match first, even for a broad record under skip", () => {
    const r = fixture("// ADR broad: keeps the rows together\nconst x = 1\n", ["batching"], "skip")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["broad", "narrow", "middle"])
  })

  it("agy: the same filter on its next turn's briefing", () => {
    const r = fixture("const x = 1\n", ["batching"], "skip")
    const agy = new AgyAdapter({ stateDir: state, bundle: BUNDLE_PATH })
    const base = { conversationId: "c1", workspacePaths: [r.root] }
    agy.handle("post-read", { ...base, toolCall: { name: "read_file", args: { Path: join(r.root, "src/ui/narrow.ts") } } })
    const out = JSON.parse(agy.handle("pre-invocation", base)) as {
      injectSteps: Array<{ systemMessage: { systemMessage: string } }>
    }
    expect(slugsIn(out.injectSteps[0].systemMessage.systemMessage)).toEqual(["narrow", "middle"])
  })

  it("treats every scope as narrow when broad-files is above the repo size", () => {
    const r = fixture("const x = 1\n", ["batching"], "skip")
    r.write(".chochin.yaml", "comments:\n  rule: RULES.md\nbriefing:\n  broad-files: 1000\n  broad-on-read: skip\n")
    expect(slugsIn(read(r, "src/ui/narrow.ts"))).toEqual(["open", "narrow", "middle", "broad"])
  })
})

describe("scope breadth", () => {
  it("counts tracked files once per scope and caches by HEAD in the state dir", () => {
    const r = fixture()
    const b = scopeBreadths(r.root, [["src/**"], ["src/ui/f1.ts", "src/ui/f*.ts"], ["nowhere/**"]])
    expect([...b.values()]).toEqual([7, 5, 0])
    const files = readdirSync(join(state, "breadth"))
    expect(files).toHaveLength(1)

    r.write("src/ui/f6.ts", "x\n").commit("more")
    resetBreadthCache()
    expect([...scopeBreadths(r.root, [["src/**"]]).values()]).toEqual([8])
  })

  it("works without a state dir", () => {
    const r = fixture()
    process.env.CHOCHIN_STATE_DIR = join(state, "missing")
    expect([...scopeBreadths(r.root, [["src/**"]]).values()]).toEqual([7])
    expect(existsSync(join(state, "missing"))).toBe(false)
  })
})

describe("broad-record keyword filter (shared stemmed matcher)", () => {
  // broad's tag keywords: batching [batch, export], api [endpoint, route], auth [jwt, token, client-key].
  it.each<[string, string[], boolean]>([
    ["export function listEndpoints() { return routeTable.endpoints }\n", ["api"], true],
    ["const accessToken = verifyJwt(x)\n", ["auth"], true],
    ["const access_token = read()\n", ["auth"], true],
    ["// issues JWTs and refresh tokens\n", ["auth"], true],
    ["// the client-key header\n", ["auth"], true],
    ["const exportBatches = 1\n", ["batching"], true],
    ["const jwtish = dialog()\n", ["auth"], false],
    ["const exporter = 1\n", ["batching"], false],
  ])("%j (tags %j) briefs broad: %s", (text, tags, expected) => {
    const r = fixture(text, tags, "keywords")
    expect(slugsIn(read(r, "src/ui/narrow.ts")).includes("broad")).toBe(expected)
  })
})

describe("briefing settings", () => {
  it("defaults to 30 / all and reads overrides", () => {
    const r = repo()
    expect(readConfig(r.root).config.briefing).toEqual({ broadFiles: 30, broadOnRead: "all", massChange: 30 })
    r.write(".chochin.yaml", "briefing:\n  broad-files: 20\n  broad-on-read: keywords\n")
    expect(readConfig(r.root)).toMatchObject({
      config: { briefing: { broadFiles: 20, broadOnRead: "keywords" } },
      errors: [],
    })
  })

  it("reports bad values and unknown keys by name", () => {
    const r = repo().write(
      ".chochin.yaml",
      "briefing:\n  broad-files: -1\n  broad-on-read: maybe\n  mass-change: 0\n  wide: 2\n",
    )
    expect(readConfig(r.root).errors).toEqual([
      "briefing.broad-files must be a whole number of at least 0",
      "briefing.broad-on-read must be one of: all, keywords, skip",
      "briefing.mass-change must be a whole number of at least 1",
      "unknown setting briefing.wide; expected one of: broad-files, broad-on-read, mass-change",
    ])
    r.write(".chochin.yaml", "briefing: 3\n")
    expect(readConfig(r.root).errors).toEqual(["briefing must be a map of settings"])
  })
})
