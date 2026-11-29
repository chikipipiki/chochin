// @ts-check
/**
 * @file Claude Code SessionStart hook that `chochin init` commits to a repo's settings, run from its vendored
 * copy: tells a person without the chochin plugin how to install it, and does nothing else.
 */
import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, relative, isAbsolute } from "node:path"
import { INSTALL_HELP, MARKETPLACE, PLUGIN } from "../init.mjs"

/**
 * Whether any chochin install applies to a session in `cwd`: one at user scope, or one scoped to a project
 * holding `cwd`. Any marketplace counts, so a development install keeps it quiet too.
 * @param {string} configDir @param {string} cwd
 */
export function chochinInstalled(configDir, cwd) {
  const path = join(configDir, "plugins", "installed_plugins.json")
  if (!existsSync(path)) return false
  /** @type {Record<string, { projectPath?: string }[]>} */
  const plugins = JSON.parse(readFileSync(path, "utf8")).plugins ?? {}
  return Object.entries(plugins).some(
    ([id, installs]) =>
      id.startsWith("chochin@") &&
      installs.some(({ projectPath }) => {
        if (!projectPath) return true
        const rel = relative(projectPath, cwd)
        return !rel.startsWith("..") && !isAbsolute(rel)
      }),
  )
}

/** The message for the person, or "" when chochin is installed. @param {string} configDir @param {string} cwd */
export function nudge(configDir, cwd) {
  if (chochinInstalled(configDir, cwd)) return ""
  return `chochin: this session works in a repo that keeps its architecture decisions with chochin, but the chochin plugin isn't installed, so Claude isn't told about them. Install it once per machine: claude plugin marketplace add ${MARKETPLACE.repo} && claude plugin install ${PLUGIN}, then restart. ${INSTALL_HELP}`
}

/** `chochin hook nudge`: reads the hook input from stdin, writes the message for the person to stdout. */
export function main() {
  try {
    /** @type {{ cwd?: string }} */
    const input = JSON.parse(readFileSync(0, "utf8"))
    const message = nudge(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), input.cwd ?? process.cwd())
    if (message) process.stdout.write(JSON.stringify({ systemMessage: message }))
  } catch {
    // CHOCHIN hooks-fail-open: an unreadable install list must never stop a session from starting
  }
}
