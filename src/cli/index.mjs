#!/usr/bin/env node
// @ts-check
// Usage: chochin <command> — see USAGE below.
import { existsSync, realpathSync } from "node:fs"
import { resolve as resolvePath } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { CliError } from "../core/errors.mjs"
import { main as agyHook } from "../hooks/adapters/agy.mjs"
import { main as claudeHook } from "../hooks/adapters/claude.mjs"
import { dispatch } from "./commands.mjs"
import { USAGE } from "./usage.mjs"

const HOOK_EVENTS = new Set(["session-start", "pre-edit", "post-read", "pre-invocation", "stop"])
/** @type {Record<string, (event: string) => void>} */
const HOOK_HARNESSES = { claude: claudeHook, agy: agyHook }

/** @type {Record<string, import("node:util").ParseArgsConfig["options"]>} */
const OPTIONS = {
  list: { tag: { type: "string", multiple: true }, status: { type: "string" } },
  search: { tag: { type: "string", multiple: true }, status: { type: "string" } },
  for: { diff: { type: "string" }, markdown: { type: "boolean" }, "link-base": { type: "string" } },
  show: {},
  refs: {},
  new: { tags: { type: "string" }, status: { type: "string" }, supersedes: { type: "string" } },
  supersede: {},
  set: {
    tags: { type: "string" },
    scope: { type: "string", multiple: true },
    exemplar: { type: "string", multiple: true },
    "no-exemplars": { type: "boolean" },
  },
  deprecate: { reason: { type: "string" } },
  resolve: {},
  lint: { base: { type: "string" } },
  comments: { diff: { type: "string" }, why: { type: "boolean" } },
  init: {},
  repos: {},
  "tags list": {},
  "tags suggest": {},
  "tags add": { covers: { type: "string" }, keywords: { type: "string" } },
  "tags edit": { covers: { type: "string" }, add: { type: "string" }, remove: { type: "string" } },
  "tags merge": {},
  "tags remove": {},
}

/** @param {string[]} argv @param {import("./commands.mjs").Io} io @returns {number} exit code */
export function run(argv, io) {
  if (argv[0] === "-C") {
    const dir = argv[1] === undefined ? "" : resolvePath(io.cwd, argv[1])
    if (!dir || !existsSync(dir)) {
      io.err(`-C needs an existing directory\n\n${USAGE}`)
      return 2
    }
    return run(argv.slice(2), { ...io, cwd: dir })
  }
  let [command, ...rest] = argv
  if (command === "tags") {
    const sub = rest[0] === undefined || rest[0].startsWith("-") ? "list" : rest.shift()
    command = `tags ${sub}`
  }
  if (!command) {
    io.err(USAGE)
    return 2
  }
  if (command === "help" || command === "--help" || command === "-h") {
    io.out(USAGE)
    return 0
  }
  const options = OPTIONS[command]
  if (!options) {
    io.err(`Unknown command: ${command}\n\n${USAGE}`)
    return 2
  }
  /** @type {{ values: Record<string, any>, positionals: string[] }} */
  let args
  try {
    args = parseArgs({ args: rest, options, allowPositionals: true, strict: true })
  } catch (e) {
    io.err(`${/** @type {Error} */ (e).message}\n\n${USAGE}`)
    return 2
  }
  try {
    return dispatch(command, args.values, args.positionals, io)
  } catch (e) {
    if (e instanceof CliError) {
      io.err(e.code === 2 ? `${e.message}\n\n${USAGE}` : e.message)
      return e.code
    }
    throw e
  }
}

/** @param {string[]} hookArgs */
function runHookCommand(hookArgs) {
  /** @type {{ values: { harness?: string }, positionals: string[] }} */
  let parsed
  try {
    parsed = parseArgs({
      args: hookArgs,
      options: { harness: { type: "string", default: "claude" } },
      allowPositionals: true,
      strict: true,
    })
  } catch (e) {
    process.stderr.write(`${/** @type {Error} */ (e).message}\n`)
    process.exitCode = 1
    return
  }
  const event = parsed.positionals[0] ?? ""
  const harness = parsed.values.harness ?? "claude"
  if (!HOOK_EVENTS.has(event)) {
    process.stderr.write(`Unknown hook "${event}"; expected one of: ${[...HOOK_EVENTS].join(", ")}\n`)
    process.exitCode = 1
    return
  }
  const handler = HOOK_HARNESSES[harness]
  if (!handler) {
    process.stderr.write(`Unknown harness "${harness}"; expected one of: ${Object.keys(HOOK_HARNESSES).join(", ")}\n`)
    process.exitCode = 1
    return
  }
  handler(event)
}

function isMain() {
  if (!process.argv[1]) return false
  try {
    return realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (isMain()) {
  const args = process.argv.slice(2)
  if (args[0] !== "hook") {
    process.exitCode = run(args, {
      cwd: process.cwd(),
      out: (line) => process.stdout.write(line + "\n"),
      err: (line) => process.stderr.write(line + "\n"),
    })
  } else {
    runHookCommand(args.slice(1))
  }
}
