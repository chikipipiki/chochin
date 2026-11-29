// @ts-check
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { CONFIG_FILE, VENDORED, config } from "./config.mjs"
import { lint } from "./lint.mjs"
import { tagsFile } from "./load.mjs"
import { CliError, repoRoot, reposUnder } from "./repo.mjs"

// This repo serves chochin as its own marketplace. Every install and update line follows these two.
export const MARKETPLACE = { name: "chochin", repo: "chikipipiki/chochin" }
export const PLUGIN = `chochin@${MARKETPLACE.name}`
export const INSTALL_HELP = `Install guide: https://github.com/chikipipiki/chochin#getting-started`
export { VENDORED }
const SETTINGS = ".claude/settings.json"
const ALLOW = "Bash(chochin:*)"

export const CONFIG_TEMPLATE = `# chochin: architecture decision records kept in this repo.
# Every setting is optional. Each is commented out, showing its default, or an example where it has none.

# Where the records and tags.yaml live.
# records: docs/adr

# The word in the pointers code leaves to a record: \`// ADR <slug>: why\`.
# marker: ADR

# Folders or files whose markers and comments chochin ignores, such as generated code.
# skip: [test/, generated/]

# The long-comment check at the end of an agent's turn; the block being present turns it on.
# comments:
#   rule: docs/comment-rule.md   # prose on how to classify a flagged comment
#   max-lines: 2                 # a block longer than this is flagged
#   near: 13                     # also flag blocks within this many lines of a change
#   why-tag: "WHY:"              # a block starting with it is a kept local why
#   exempt: [TODO]               # comment starts that never count (API docs, shebangs and tool directives never do)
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

/** The bundle this code runs from; from source, the built one next to it. */
export function bundlePath() {
  const self = fileURLToPath(import.meta.url)
  return basename(self) === "chochin.mjs" ? self : fileURLToPath(new URL("../plugin/lib/chochin.mjs", import.meta.url))
}

/** The version in a bundle's `// chochin <version>` header, or null. @param {string} path */
export function bundleVersion(path) {
  return /^\/\/ chochin (\S+)$/m.exec(readFileSync(path, "utf8").slice(0, 300))?.[1] ?? null
}

/** @param {string} root @param {string} file @param {string} content */
function writeNew(root, file, content) {
  if (existsSync(join(root, file))) return `kept ${file} (exists)`
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), content)
  return `wrote ${file}`
}

/** @param {unknown} command */
const isNudge = (command) => typeof command === "string" && command.includes("chochin.mjs") && command.endsWith(" hook nudge")

/**
 * The settings a session started in `dir` needs, keeping every other one: `chochin` commands allowed (the
 * briefings and the Stop hook send agents to chochin, which would otherwise ask the person every time), and the
 * install nudge, run from the vendored copy at `vendored` (relative to `dir`). A nudge already there is
 * pointed at `vendored`. `ifPresent` is for a folder's nudge, which runs another repo's copy: that checkout
 * can lack the file (an older branch, or the repo isn't there), so the nudge then says nothing.
 * @param {string} dir @param {string} vendored @param {{ ifPresent?: boolean }} [opts]
 */
export function sessionSettings(dir, vendored, { ifPresent = false } = {}) {
  const path = join(dir, SETTINGS)
  /** @type {Record<string, any>} */
  let settings = {}
  if (existsSync(path)) {
    try {
      settings = JSON.parse(readFileSync(path, "utf8"))
    } catch {
      throw new CliError(`${SETTINGS} isn't valid JSON; fix it, then run chochin init again`, 1)
    }
  }
  const changes = []
  const allow = ((settings.permissions ??= {}).allow ??= [])
  if (!allow.includes(ALLOW)) {
    allow.push(ALLOW)
    changes.push(`${ALLOW} allowed`)
  }
  // WHY: `vendored` holds directory names; unescaped, a `$(…)` or `"` in one would run as shell at session start
  const file = `"\${CLAUDE_PROJECT_DIR}/${vendored.replace(/["$`\\]/g, "\\$&")}"`
  const command = ifPresent ? `[ ! -f ${file} ] || node ${file} hook nudge` : `node ${file} hook nudge`
  /** @type {{ hooks?: Record<string, any>[] }[]} */
  const starts = ((settings.hooks ??= {}).SessionStart ??= [])
  const existing = starts.flatMap((group) => group.hooks ?? []).find((hook) => isNudge(hook.command))
  if (!existing) {
    starts.push({ hooks: [{ type: "command", command, timeout: 10 }] })
    changes.push("install nudge added")
  } else if (existing.command !== command) {
    existing.command = command
    changes.push(`install nudge now runs ${vendored}`)
  }
  if (changes.length === 0) return `kept ${SETTINGS} (${ALLOW} allowed, install nudge set)`
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(settings, null, 2) + "\n")
  return `updated ${SETTINGS} (${changes.join(", ")})`
}

/**
 * Sets a git repo up for chochin; never overwrites a file, so it's safe to run again.
 * @param {string} root @param {string} bundle @returns {string[]}
 */
export function init(root, bundle) {
  const done = [writeNew(root, CONFIG_FILE, CONFIG_TEMPLATE)]
  config(root)
  done.push(writeNew(root, tagsFile(root), TAGS_TEMPLATE), sessionSettings(root, VENDORED))
  if (existsSync(join(root, VENDORED))) done.push(`kept ${VENDORED} (chochin vendor updates it)`)
  else {
    mkdirSync(join(root, dirname(VENDORED)), { recursive: true })
    copyFileSync(bundle, join(root, VENDORED))
    done.push(`wrote ${VENDORED} (chochin ${bundleVersion(bundle) ?? "dev"}) for CI and plain terminals`)
  }
  return [...done.map((line) => `  ${line}`), "", ...lintSummary(root)]
}

/** What follows `init`, said once however many repos it set up. */
export const NEXT_STEPS = [
  "Next:",
  `  Each person, once per machine: claude plugin marketplace add ${MARKETPLACE.repo}`,
  `                                 claude plugin install ${PLUGIN}   (user scope, the default: once covers every repo)`,
  `                                 ${INSTALL_HELP}`,
  `  CI: run \`node ${VENDORED} lint\` on every pull request.`,
]

/**
 * The git repos below `cwd`, two levels down, then the one holding `cwd`, numbered and each marked by whether
 * it uses chochin, for a person to pick the ones to set up. Empty when there are none.
 * @param {string} cwd @returns {string[]}
 */
export function repoList(cwd) {
  const below = reposUnder(cwd, 2, (path) => existsSync(join(path, ".git"))).sort()
  /** @type {{ root: string, label: string }[]} */
  const entries = below.map((root) => ({ root, label: relative(cwd, root).split(sep).join("/") }))
  let holding = null
  try {
    holding = repoRoot(cwd)
  } catch {}
  if (holding) entries.push({ root: holding, label: relative(cwd, holding).split(sep).join("/") || "." })
  const width = Math.max(0, ...entries.map((e) => e.label.length))
  const number = String(entries.length).length
  return entries.map((e, i) => {
    const status = existsSync(join(e.root, CONFIG_FILE)) ? "uses chochin" : "not set up"
    const line = `${String(i + 1).padStart(number)}. ${e.label.padEnd(width)}  ${status}`
    return e.root === holding ? `${line}  (this folder's repo)` : line
  })
}

/**
 * What lint finds in the repo as it stands, so code that already looks like a marker (fixtures, generated
 * code) shows up while the repo is set up, not as the Stop hook blocking an agent's first turn.
 * @param {string} root
 */
function lintSummary(root) {
  const { errors } = lint(root)
  if (errors.length === 0) return ["chochin lint passes."]
  /** @type {Map<string, import("./lint.mjs").Finding[]>} */
  const byFolder = new Map()
  for (const e of errors) {
    const slash = e.where.indexOf("/")
    const folder = slash < 0 ? e.where : e.where.slice(0, slash + 1)
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), e])
  }
  const lines = [`chochin lint finds ${errors.length} error(s), and the Stop hook blocks agents until they're fixed:`]
  for (const [folder, found] of byFolder) {
    if (found.length > 3) lines.push(`  ${folder}  ${found.length} errors, such as ${found[0].where}: ${found[0].message}`)
    else found.forEach((e) => lines.push(`  ${e.where}: ${e.message}`))
  }
  /** @param {import("./lint.mjs").Finding} e */
  const isMarker = (e) => e.message.startsWith("marker names no record")
  if (errors.some(isMarker))
    lines.push(`Markers in fixtures or generated code: list their folders in ${CONFIG_FILE}, as in skip: [test/, generated/]. Then run chochin lint again.`)
  if (!errors.every(isMarker))
    lines.push("Errors in the records themselves are fixed through the chochin:maintaining-decisions skill.")
  return lines
}

/** Replaces the vendored copy with this bundle. @param {string} root @param {string} bundle */
export function vendor(root, bundle) {
  const target = join(root, VENDORED)
  const to = bundleVersion(bundle) ?? "dev"
  if (!existsSync(target)) {
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(bundle, target)
    return `wrote ${VENDORED} (chochin ${to})`
  }
  if (readFileSync(target, "utf8") === readFileSync(bundle, "utf8")) return `${VENDORED} is already chochin ${to}`
  const from = bundleVersion(target) ?? "unknown"
  copyFileSync(bundle, target)
  return `updated ${VENDORED}: chochin ${from} → ${to}`
}
