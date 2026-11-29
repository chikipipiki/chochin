#!/usr/bin/env node
// Usage: chochin <command> — see USAGE in ../core/usage.ts.
import { realpathSync, statSync } from "node:fs"
import { resolve as resolvePath } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { CliError } from "../core/errors.ts"
import { USAGE } from "../core/usage.ts"
import {
  HARNESS_NAMES,
  HOOK_EVENTS,
  createHarnessAdapter,
  isHarnessName,
  isHookEvent,
} from "../hooks/adapters/index.ts"
import { dispatch, isCommand, type Io } from "./commands.ts"

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function isExistingDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

export function run(argv: readonly string[], io: Io): number {
  if (argv[0] === "-C") {
    if (!argv[1]) {
      io.err(`-C needs an existing directory\n\n${USAGE}`)
      return 2
    }
    const dir = resolvePath(io.cwd, argv[1])
    if (!isExistingDirectory(dir)) {
      io.err(`-C needs an existing directory\n\n${USAGE}`)
      return 2
    }
    return run(argv.slice(2), { ...io, cwd: dir })
  }
  let [command, ...rest] = argv
  if (command === "tags") {
    const sub = rest[0] === undefined || rest[0].startsWith("-") ? "list" : rest.shift()
    command = `tags ${sub ?? "list"}`
  }
  if (!command) {
    io.err(USAGE)
    return 2
  }
  if (command === "help" || command === "--help" || command === "-h") {
    io.out(USAGE)
    return 0
  }
  if (!isCommand(command)) {
    io.err(`Unknown command: ${command}\n\n${USAGE}`)
    return 2
  }
  try {
    return dispatch(command, rest, io)
  } catch (err: unknown) {
    if (err instanceof CliError) {
      io.err(err.exitCode === 2 ? `${err.message}\n\n${USAGE}` : err.message)
      return err.exitCode
    }
    throw err
  }
}

function runHookCli(hookArgs: readonly string[]): void {
  let event = ""
  let harness = "claude"
  try {
    const parsed = parseArgs({
      args: [...hookArgs],
      options: { harness: { type: "string", default: "claude" } },
      allowPositionals: true,
      strict: true,
    })
    event = parsed.positionals[0] ?? ""
    harness = typeof parsed.values.harness === "string" ? parsed.values.harness : "claude"
  } catch (err: unknown) {
    process.stderr.write(`${errorMessage(err)}\n`)
    process.exitCode = 1
    return
  }
  if (!isHookEvent(event)) {
    process.stderr.write(`Unknown hook "${event}"; expected one of: ${HOOK_EVENTS.join(", ")}\n`)
    process.exitCode = 1
    return
  }
  if (!isHarnessName(harness)) {
    process.stderr.write(`Unknown harness "${harness}"; expected one of: ${HARNESS_NAMES.join(", ")}\n`)
    process.exitCode = 1
    return
  }
  createHarnessAdapter(harness).runFromStdin(event)
}

function isMain(): boolean {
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
    runHookCli(args.slice(1))
  }
}
