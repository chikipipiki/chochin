import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { parseShellCommand, showsContent } from "../../src/hooks/shell.ts"

const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "chochin-shell-")))
mkdirSync(join(dir, "src"))
writeFileSync(join(dir, "a.ts"), "a\n")
writeFileSync(join(dir, "b.ts"), "b\n")
writeFileSync(join(dir, "src/c.ts"), "c\n")
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const reads = (cmd: string): string[] =>
  parseShellCommand(cmd, dir, { findRoot: () => null }).files.map((f) => f.slice(dir.length + 1))

describe("shell commands that show no content are not reads", () => {
  it.each([
    "ls a.ts",
    "ls -la a.ts src/c.ts",
    "/bin/ls a.ts",
    "stat a.ts",
    "test -f a.ts",
    "[ -f a.ts ]",
    "wc -l a.ts",
    "du -sh a.ts",
    "find a.ts -newer b.ts",
    "file a.ts",
    "mkdir -p src && touch a.ts",
    "chmod +x a.ts",
    "rm a.ts",
    "mv a.ts b.ts",
    "git status a.ts",
    "git add a.ts b.ts",
    "git -C . add a.ts",
    "git log a.ts",
    "git log --oneline -- a.ts",
    "git diff --stat a.ts",
    "git diff --stat=200 a.ts",
    "git diff --name-only a.ts",
    "git diff --name-status -- a.ts",
    "git diff --quiet a.ts",
    "git show --stat HEAD -- a.ts",
    "git show -s HEAD -- a.ts",
    "grep -l foo a.ts",
    "grep -rl foo a.ts",
    "grep -L foo a.ts",
    "grep -c foo a.ts",
    "grep -q foo a.ts",
    "grep -iq foo a.ts",
    "grep --files-with-matches foo a.ts",
    "grep --count foo a.ts",
    "grep --quiet foo a.ts",
    "rg -l foo a.ts",
    "rg -c foo a.ts",
    "rg --files-with-matches foo a.ts",
    "cp a.ts b.ts",
    "cp -t src a.ts b.ts",
  ])("%s", (cmd) => {
    expect(reads(cmd)).toEqual([])
  })
})

describe("only content commands are reads: runners, linters, interpreters and build tools are not", () => {
  it.each([
    "npx vitest run a.ts",
    "npm test -- a.ts",
    "pnpm exec jest a.ts",
    "npx eslint a.ts src/c.ts",
    "npx tsc --noEmit a.ts",
    "npx prettier --check a.ts",
    "node a.ts",
    "python a.ts",
    "python3 -m pytest a.ts",
    "bash a.ts",
    "make a.ts",
    "cargo build",
    "go test ./a.ts",
    "sudo node a.ts",
    "xargs node a.ts",
    "vim a.ts",
  ])("%s", (cmd) => {
    expect(reads(cmd)).toEqual([])
  })
})

describe("shell commands that show content stay reads", () => {
  it.each<[string, string[]]>([
    ["cat a.ts", ["a.ts"]],
    ["head -n 5 a.ts", ["a.ts"]],
    ["tail a.ts", ["a.ts"]],
    ["sed -n 1,5p a.ts", ["a.ts"]],
    ["less a.ts", ["a.ts"]],
    ["awk '{print}' a.ts", ["a.ts"]],
    ["diff a.ts b.ts", ["a.ts", "b.ts"]],
    ["git diff a.ts", ["a.ts"]],
    ["git diff --exit-code a.ts", ["a.ts"]],
    ["git diff --stat -p a.ts", ["a.ts"]],
    ["git show HEAD -- a.ts", ["a.ts"]],
    ["git log -p a.ts", ["a.ts"]],
    ["git log --patch -- a.ts", ["a.ts"]],
    ["git blame a.ts", ["a.ts"]],
    ["grep foo a.ts", ["a.ts"]],
    ["grep -n foo a.ts", ["a.ts"]],
    ["grep -A3 foo a.ts", ["a.ts"]],
    ["grep -e -l a.ts", ["a.ts"]],
    ["rg -L foo a.ts", ["a.ts"]],
    ["ls a.ts && cat b.ts", ["b.ts"]],
    ["cat a.ts | wc -l", ["a.ts"]],
    ["grep -l foo a.ts | xargs cat b.ts", ["b.ts"]],
    ["xargs -n 1 head a.ts", ["a.ts"]],
    ["nl a.ts", ["a.ts"]],
    ["jq . a.ts", ["a.ts"]],
    ["sort a.ts | uniq", ["a.ts"]],
    ["/usr/bin/tac a.ts", ["a.ts"]],
    ["env LC_ALL=C cut -c1-3 a.ts", ["a.ts"]],
  ])("%s", (cmd, expected) => {
    expect(reads(cmd)).toEqual(expected)
  })
})

describe("only content-printing git subcommands are reads, behind wrappers too", () => {
  it.each([
    "git checkout -- a.ts",
    "git restore a.ts",
    "git rm --cached a.ts",
    "git commit -m msg a.ts",
    "git ls-files a.ts",
    "git mv a.ts src/t.cs",
    "git status a.ts",
    "git diff --compact-summary a.ts",
    "git diff --dirstat=files a.ts",
    "git diff --summary a.ts",
    "git log --stat -- a.ts",
    "git grep -l Service -- a.ts",
    "git grep --name-only Service -- a.ts",
    "rg --files a.ts",
    "env ls a.ts",
    "env -i FOO=1 git status a.ts",
    "sudo -u root ls a.ts",
    "time stat a.ts",
    "nice -n 5 wc a.ts",
    "timeout 5 ls a.ts",
  ])("not a read: %s", (cmd) => {
    expect(reads(cmd)).toEqual([])
  })

  it.each([
    "git diff a.ts",
    "git show HEAD -- a.ts",
    "git blame a.ts",
    "git log -p -- a.ts",
    "git grep Service -- a.ts",
    "git diff --stat -p a.ts",
    "env FOO=1 cat a.ts",
    "sudo -u root cat a.ts",
    "time cat a.ts",
    "nice -n 5 cat a.ts",
    "timeout -s KILL 5 cat a.ts",
    "FOO=1 env BAR=2 sed -n 1p a.ts",
  ])("a read: %s", (cmd) => {
    expect(reads(cmd)).toEqual(["a.ts"])
  })

  it("cat-file reads only with -p", () => {
    expect(showsContent(["git", "cat-file", "-p", "HEAD:a.ts"], 0)).toBe(true)
    expect(showsContent(["git", "cat-file", "-t", "HEAD"], 0)).toBe(false)
  })
})
