import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { BRIEFING_DEFAULTS, CONFIG_FILE, DEFAULT_RECORDS, DEFAULT_TAGS, config, tagsFile } from "../core/config.ts"
import { repoRoot, reposUnder } from "../core/git.ts"
import { toPosix } from "../core/paths.ts"
import { lint, type Finding } from "../records/lint.ts"

const MARKETPLACE = { name: "chochin", repo: "chikipipiki/chochin" } as const
const INSTALL_HELP = "Install guide: https://github.com/chikipipiki/chochin#installation"

export const CONFIG_TEMPLATE = `# chochin: architecture decision records kept in this repo.
# Every setting is optional. Each is commented out, showing its default, or an example where it has none.

# Where the records and tag vocabulary live.
# records: ${DEFAULT_RECORDS}
# tags: ${DEFAULT_TAGS}

# The word in the pointers code leaves to a record: \`// ADR <slug>: why\`.
# marker: ADR

# Folders, files or globs whose markers and comments chochin ignores, such as generated code.
# skip: [test/, generated/, "packages/*/fixtures/"]

# The long-comment check at the end of an agent's turn; the block being present turns it on.
# comments:
#   rule: docs/comment-rule.md   # prose on how to classify a flagged comment
#   max-lines: 2                 # a block longer than this is flagged
#   near: 13                     # also flag blocks within this many lines of a change
#   why-tag: "WHY:"              # a block starting with it is a kept local why
#   exempt: [TODO]               # comment starts that never count (API docs, shebangs and tool directives never do)

# How hooks brief agents on the records for what they read and edit.
# briefing:
#   broad-files: ${BRIEFING_DEFAULTS.broadFiles}              # a record whose scope matches more tracked files is broad
#   broad-on-read: ${BRIEFING_DEFAULTS.broadOnRead}          # broad records after a read: all, keywords, or skip (edit pause still catches skipped ones)
#   mass-change: ${BRIEFING_DEFAULTS.massChange}              # a shell call that changed more files is told in one line, no records
`

const TAGS_TEMPLATE = `# The tag vocabulary. Each tag says what it covers and the words that find it; chochin search
# matches those words, so name them the way people ask. Add tags with: chochin tags add <name> --covers "..." --keywords a,b
#
# api:
#   covers: HTTP endpoints, their requests and responses
#   keywords:
#     - endpoint
#     - route
`

function writeNew(root: string, file: string, content: string): string {
  if (existsSync(join(root, file))) return `kept ${file} (exists)`
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), content)
  return `wrote ${file}`
}

/**
 * Sets a git repo up for chochin (harness-neutral); never overwrites existing files.
 */
export function init(root: string): string[] {
  const done = [writeNew(root, CONFIG_FILE, CONFIG_TEMPLATE)]
  config(root)
  done.push(writeNew(root, tagsFile(root), TAGS_TEMPLATE))
  return [...done.map((line) => `  ${line}`), "", ...lintSummary(root)]
}

export const NEXT_STEPS: readonly string[] = [
  "Next:",
  `  Claude Code: claude plugin marketplace add ${MARKETPLACE.repo} && claude plugin install chochin@${MARKETPLACE.name}`,
  `  Antigravity (agy): agy plugin install https://github.com/${MARKETPLACE.repo}/tree/main/plugins/chochin (${INSTALL_HELP})`,
  "  CI: run `npx chochin lint --base origin/<base branch>` on every pull request (GitHub Actions: `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`, checkout with fetch-depth: 0).",
]

/**
 * Lists git repos up to two levels below `cwd`, then the repo holding `cwd`, marked by chochin setup status.
 */
export function repoList(cwd: string): string[] {
  const below = reposUnder(cwd, 2, (path) => existsSync(join(path, ".git"))).sort()
  const entries: Array<{ root: string; label: string }> = below.map((root) => ({
    root,
    label: toPosix(relative(cwd, root)),
  }))
  let holding: string | null = null
  try {
    holding = repoRoot(cwd)
  } catch {
    // Not inside a git repo; only list child repos below cwd.
  }
  if (holding) entries.push({ root: holding, label: toPosix(relative(cwd, holding)) || "." })
  const width = Math.max(0, ...entries.map((e) => e.label.length))
  const number = String(entries.length).length
  return entries.map((e, i) => {
    const status = existsSync(join(e.root, CONFIG_FILE)) ? "uses chochin" : "not set up"
    const line = `${String(i + 1).padStart(number)}. ${e.label.padEnd(width)}  ${status}`
    return e.root === holding ? `${line}  (this folder's repo)` : line
  })
}

function lintSummary(root: string): string[] {
  const { errors } = lint(root)
  if (errors.length === 0) return ["chochin lint passes."]
  const byFolder = new Map<string, Finding[]>()
  for (const e of errors) {
    const slash = e.where.indexOf("/")
    const folder = slash < 0 ? e.where : e.where.slice(0, slash + 1)
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), e])
  }
  const lines = [`chochin lint finds ${errors.length} error(s), and the Stop hook blocks agents until they're fixed:`]
  for (const [folder, found] of byFolder) {
    if (found.length > 3) {
      lines.push(`  ${folder}  ${found.length} errors, such as ${found[0].where}: ${found[0].message}`)
    } else {
      found.forEach((e) => lines.push(`  ${e.where}: ${e.message}`))
    }
  }
  const isMarker = (e: Finding): boolean => e.message.startsWith("marker names no record")
  if (errors.some(isMarker)) {
    lines.push(
      `Markers in fixtures or generated code: list their folders in ${CONFIG_FILE}, as in skip: [test/, generated/]. Then run chochin lint again.`,
    )
  }
  if (!errors.every(isMarker)) {
    lines.push("Errors in the records themselves are fixed through the maintain skill.")
  }
  return lines
}
