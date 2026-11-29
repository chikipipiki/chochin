// @ts-check
/**
 * @file Claude Code SessionStart hook: tells the agent where the repo's decisions live and when to search them, so
 * a repo needs no CLAUDE.md lines for it; defines the `chochin` command in the session's Bash; warns the person when the plugin and the repo's vendored copy
 * differ; after a compaction, forgets which records the agent was shown.
 */
import { appendFileSync, existsSync, readFileSync, realpathSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { CONFIG_FILE, findRoot, readConfig } from "../config.mjs"
import { MARKETPLACE, PLUGIN, VENDORED, bundlePath, bundleVersion } from "../init.mjs"
import { loadRecords, status } from "../load.mjs"
import { reposUnder } from "../repo.mjs"
import { readCommands } from "../usage.mjs"
import { openSession } from "./session.mjs"

/**
 * A compaction can summarise the briefings away while the state still counts them as shown, so the next
 * read or edit briefs the agent again.
 * @param {import("./session.mjs").HookInput & { source?: string }} input @param {string} [stateDir]
 */
export function forgetShown(input, stateDir) {
  if (input.source !== "compact") return
  const session = openSession(input, stateDir)
  session.state.shown = []
  session.save()
}

/** @param {string} path */
function isRoot(path) {
  if (!existsSync(join(path, CONFIG_FILE))) return false
  const root = findRoot(path)
  return root !== null && relative(realpathSync.native(path), root) === ""
}

/** @param {string} root */
function openQuestions(root) {
  return loadRecords(root).filter((r) => status(r) === "undecided").length
}

/**
 * The ADR repos a session started in `cwd` works on: the one holding it, if any, first (labelled null), then
 * those in the directories below it, labelled by their path from `cwd`.
 * @param {string} cwd @returns {{ root: string, label: string | null }[]}
 */
export function reposAt(cwd) {
  const root = findRoot(cwd)
  const below = reposUnder(cwd, 2, isRoot).map((path) => ({ root: realpathSync.native(path), label: relative(cwd, path).split(sep).join("/") }))
  return root ? [{ root, label: null }, ...below] : below
}

/**
 * The line that starts a session: inside an ADR repo, where its records live and when to use them; in a
 * directory holding ADR repos, which ones. "" when there are none.
 * @param {ReturnType<typeof reposAt>} repos
 */
export function sessionLine(repos) {
  if (repos.length === 0) return ""
  /** @param {ReturnType<typeof reposAt>} labelled */
  const listed = (labelled) =>
    labelled.map(({ root, label }) => `  ${label}: records in ${readConfig(root).config.records}/, ${openQuestions(root)} open question(s)`)
  const inOne =
    "Before introducing a mechanism in one (a helper, abstraction, cache, retry, pattern or new seam), run `chochin -C <repo> search <what it does>`: an accepted record means use what it names. Undecided records are open questions (`chochin -C <repo> list --status undecided`); never treat one as settled in code. Recording, superseding, resolving or deprecating one goes through the chochin:maintaining-decisions skill."
  if (repos[0].label === null) {
    const { root } = repos[0]
    const below = repos.slice(1)
    return [
      `This repo keeps its architecture decisions as records in ${readConfig(root).config.records}/ (chochin). Before introducing a mechanism (a helper, abstraction, cache, retry, pattern or new seam), run \`chochin search <what it does>\`: an accepted record means use what it names.`,
      `Undecided records are open questions (${openQuestions(root)} now: \`chochin list --status undecided\`); never treat one as settled in code. Recording, superseding, resolving or deprecating one goes through the chochin:maintaining-decisions skill.`,
      ...(below.length === 0
        ? []
        : ["The repos below it keep their own records, for their own files (chochin):", ...listed(below), inOne]),
      "Commands that read the records (`chochin help` lists every command):",
      ...readCommands(),
    ].join("\n")
  }
  return [
    "These repos keep their architecture decisions as records (chochin):",
    ...listed(repos),
    inOne,
    "Commands that read the records, run as `chochin -C <repo> <command>` (`chochin help` lists every command):",
    ...readCommands(),
  ].join("\n")
}

/** @param {string} version */
function semver(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  return m ? m.slice(1).map(Number) : null
}

/**
 * For the person, not the agent: the repos whose vendored copy, which CI runs, is a different version from
 * the running plugin, so the plugin's lint can pass what CI fails. Never blocks; "" when they agree, or a
 * repo vendors no copy.
 * @param {ReturnType<typeof reposAt>} repos @param {string | null} running
 */
export function versionWarning(repos, running) {
  if (!running) return ""
  const notes = []
  for (const { root, label } of repos) {
    const path = join(root, VENDORED)
    const vendored = existsSync(path) ? bundleVersion(path) : null
    if (!vendored || vendored === running) continue
    const [a, b] = [semver(running), semver(vendored)]
    const newer = a && b ? a[0] - b[0] || a[1] - b[1] || a[2] - b[2] : 0
    const fix =
      newer > 0
        ? "ask Claude to run chochin vendor, in a pull request of its own"
        : newer < 0
          ? `update the plugin: claude plugin marketplace update ${MARKETPLACE.name} && claude plugin update ${PLUGIN} --scope user, then restart`
          : "bring them to the same version"
    notes.push(`chochin: the plugin is ${running} but ${label ?? "this repo"}'s ${VENDORED}, which CI runs, is ${vendored}; ${fix}.`)
  }
  return notes.join("\n")
}

/**
 * Puts `chochin` in the session's Bash as a function that runs the plugin's launcher, by appending it to the
 * script Claude Code runs before each Bash command. Only a plugin hook gets both variables, so the vendored
 * copy run from a repo's own hooks defines nothing.
 * @param {NodeJS.ProcessEnv} env
 */
export function defineCommand(env) {
  const { CLAUDE_PLUGIN_ROOT: root, CLAUDE_ENV_FILE: file } = env
  if (!root || !file) return
  // WHY: org-synced Claude Code plugins may not ship a top-level bin/
  const launcher = `${root.split("\\").join("/")}/scripts/chochin`
  const line = `chochin() { '${launcher.replaceAll("'", "'\\''")}' "$@"; }\n`
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  if (!current.includes(line)) appendFileSync(file, line)
}

/** `chochin hook session-start`: reads the hook input from stdin, writes the session line to stdout. */
export function main() {
  try {
    defineCommand(process.env)
  } catch {
    // CHOCHIN hooks-fail-open: without the command the briefing still reaches the agent
  }
  try {
    /** @type {import("./session.mjs").HookInput & { source?: string }} */
    const input = JSON.parse(readFileSync(0, "utf8"))
    forgetShown(input)
    const repos = input.cwd ? reposAt(input.cwd) : []
    const context = sessionLine(repos)
    const warning = versionWarning(repos, bundleVersion(bundlePath()))
    /** @type {Record<string, unknown>} */
    const output = {}
    if (context) output.hookSpecificOutput = { hookEventName: "SessionStart", additionalContext: context }
    if (warning) output.systemMessage = warning
    if (context || warning) process.stdout.write(JSON.stringify(output))
  } catch {
    // CHOCHIN hooks-fail-open: a stale briefing state must never stop a session from starting
  }
}
