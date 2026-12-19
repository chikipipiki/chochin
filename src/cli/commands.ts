import { readFileSync, realpathSync } from "node:fs"
import { join, resolve as resolvePath } from "node:path"
import { parseArgs, type ParseArgsOptionsConfig } from "node:util"
import { CONFIG_FILE, commentSettings, findRoot, locate } from "../core/config.ts"
import { CliError } from "../core/errors.ts"
import { listFiles, repoRoot } from "../core/git.ts"
import { formatApplicable, formatLine, formatMarkdown } from "../records/format.ts"
import { lint } from "../records/lint.ts"
import {
  applicableTo,
  applicableToDiff,
  changedRecords,
  expandPaths,
  refs,
  type ApplicableResult,
} from "../records/match.ts"
import type { AdrRecord } from "../records/record.ts"
import { RecordRepository } from "../records/repository.ts"
import { list, search } from "../records/search.ts"
import { changedComments, formatBlock, longComments, whyComments, type CommentBlock } from "../scan/comments.ts"
import { GENERIC_WORDS } from "../vocab/stem.ts"
import { Vocabulary, tagUsage } from "../vocab/vocabulary.ts"
import { NEXT_STEPS, init, repoList } from "./init.ts"

export interface Io {
  cwd: string
  /** The `-C <dir>` arguments as given, in order, so a printed command can repeat them. */
  dirArgs?: readonly string[]
  out: (line: string) => void
  err: (line: string) => void
  today?: Date
}

type OptionDescriptor = ParseArgsOptionsConfig[string]
type OptionValue<T extends OptionDescriptor> = T["type"] extends "boolean"
  ? T["multiple"] extends true
    ? boolean[] | undefined
    : boolean | undefined
  : T["multiple"] extends true
    ? string[] | undefined
    : string | undefined

type ParsedValues<O extends ParseArgsOptionsConfig> = {
  readonly [K in keyof O]: OptionValue<O[K]>
}

interface StandaloneContext<V> {
  readonly command: string
  readonly cwd: string
  readonly values: V
  readonly positionals: readonly string[]
  readonly io: Io
}

interface RepoContext<V> {
  readonly command: string
  readonly cwd: string
  readonly root: string
  readonly locatedRels: readonly string[] | null
  readonly values: V
  readonly positionals: readonly string[]
  readonly io: Io
}

type CommandExecutor = (command: string, args: readonly string[], io: Io) => number

function parseCommandArgs<const O extends ParseArgsOptionsConfig>(
  args: readonly string[],
  options: O,
): { values: ParsedValues<O>; positionals: string[] } {
  try {
    const parsed = parseArgs({ args: [...args], options, allowPositionals: true, strict: true })
    return { values: parsed.values as unknown as ParsedValues<O>, positionals: parsed.positionals }
  } catch (err: unknown) {
    throw new CliError(err instanceof Error ? err.message : String(err), 2)
  }
}

function resolveCwd(cwd: string): string {
  try {
    return realpathSync.native(cwd)
  } catch {
    throw new CliError(`working directory does not exist: ${cwd}`, 1)
  }
}

function locatePaths(cwd: string, paths: readonly string[]): { root: string; rels: string[] } {
  const found = paths.map((p) => {
    const at = locate(cwd, p)
    if (!at) throw new CliError(`${p} isn't inside an ADR repo (no ${CONFIG_FILE} at its git root)`, 1)
    return at
  })
  const root = found[0].root
  if (found.some((at) => at.root !== root)) {
    throw new CliError("the paths are in different repos; run chochin once per repo", 2)
  }
  return { root, rels: found.map((at) => at.rel) }
}

function expectArgs(command: string, positionals: readonly string[], n: number): void {
  if (positionals.length !== n) throw new CliError(`${command} takes ${n} argument(s)`, 2)
}

function standaloneCommand<const O extends ParseArgsOptionsConfig>(
  options: O,
  handler: (ctx: StandaloneContext<ParsedValues<O>>) => number,
): CommandExecutor {
  return (command, args, io) => {
    const { values, positionals } = parseCommandArgs(args, options)
    const cwd = resolveCwd(io.cwd)
    return handler({ command, cwd, values, positionals, io })
  }
}

function repoCommand<const O extends ParseArgsOptionsConfig>(
  options: O,
  handler: (ctx: RepoContext<ParsedValues<O>>) => number,
  locatePositionals?: (values: ParsedValues<O>, positionals: readonly string[]) => boolean,
): CommandExecutor {
  return (command, args, io) => {
    const { values, positionals } = parseCommandArgs(args, options)
    const cwd = resolveCwd(io.cwd)
    const located = locatePositionals?.(values, positionals) ? locatePaths(cwd, positionals) : null
    const root = located?.root ?? findRoot(cwd)
    if (!root) {
      throw new CliError(`not inside an ADR repo (no ${CONFIG_FILE} at the git root); cd into one or pass -C <dir>`, 1)
    }
    return handler({ command, cwd, root, locatedRels: located?.rels ?? null, values, positionals, io })
  }
}

const STANDALONE_COMMANDS = {
  repos: standaloneCommand({}, ({ cwd, positionals, io }) => {
    if (positionals.length > 0) throw new CliError("repos takes no arguments", 2)
    const lines = repoList(cwd)
    if (lines.length === 0) throw new CliError("No git repo in this folder or the two levels below it", 1)
    lines.forEach((line) => io.out(line))
    return 0
  }),

  init: standaloneCommand({}, ({ cwd, positionals, io }) => {
    let dirs: readonly string[] = positionals
    if (dirs.length === 0) {
      try {
        dirs = [repoRoot(cwd)]
      } catch {
        throw new CliError("chochin init runs inside a git repo", 1)
      }
    }
    const roots: string[] = []
    const outside: string[] = []
    for (const dir of dirs) {
      try {
        roots.push(repoRoot(resolvePath(cwd, dir)))
      } catch {
        outside.push(dir)
      }
    }
    if (outside.length > 0) {
      throw new CliError(`Not inside a git repo, so nothing was set up: ${outside.join(", ")}`, 1)
    }
    for (const root of new Set(roots)) {
      io.out(`Setting up chochin in ${root}:`)
      init(root).forEach((line) => io.out(line))
      io.out("")
    }
    NEXT_STEPS.forEach((line) => io.out(line))
    return 0
  }),
} as const satisfies Record<string, CommandExecutor>

/** How many records `search` prints without --all. */
const SEARCH_SHOWN = 10

/**
 * The share of a slug's full score (every slug word in every field) a record needs for `new` to name it: for a
 * two-word slug of equally rare words, one word in the title and the Decision, not one word in the title or the body
 * alone.
 */
const NEW_FLOOR = 1 / 3

const REPO_COMMANDS = {
  list: repoCommand(
    { tag: { type: "string", multiple: true }, status: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 0)
      Vocabulary.load(root).assertKnown(values.tag ?? [])
      const records = new RecordRepository(root).loadAll()
      list(records, { tags: values.tag, status: values.status }).forEach((r) => io.out(formatLine(r)))
      return 0
    },
  ),

  search: repoCommand(
    { tag: { type: "string", multiple: true }, status: { type: "string" }, all: { type: "boolean" } },
    ({ root, values, positionals, io }) => {
      if (positionals.length === 0) throw new CliError("search needs text", 2)
      const vocab = Vocabulary.load(root)
      vocab.assertKnown(values.tag ?? [])
      const filter = { tags: values.tag, status: values.status }
      const text = positionals.join(" ")
      const records = new RecordRepository(root).loadAll()
      const found = search(records, text, filter, vocab)
      if (found.length === 0) io.out("No records match.")
      const shown = values.all ? found : found.slice(0, SEARCH_SHOWN)
      for (const { record, viaTags } of shown) {
        io.out(formatLine(record) + (viaTags.length > 0 ? `  (via tag ${viaTags.join(", ")})` : ""))
      }
      if (shown.length < found.length) {
        const dirs = (io.dirArgs ?? []).map((d) => ` -C ${d}`).join("")
        const flags = [
          ...(values.tag ?? []).map((t) => ` --tag ${t}`),
          values.status !== undefined ? ` --status ${values.status}` : "",
        ].join("")
        io.out(`… and ${found.length - shown.length} more: chochin${dirs} search ${text}${flags} --all`)
      }
      const missed = vocab.nonKeywords(text)
      if (missed.length > 0) {
        io.out(
          `Not keywords: ${missed.join(", ")}. If you then find the record one of them meant (a hook briefing, a marker, another search), add it to that record's tag: chochin tags edit <tag> --add <word>`,
        )
      }
      return 0
    },
  ),

  for: repoCommand(
    { diff: { type: "string" }, markdown: { type: "boolean" }, "link-base": { type: "string" } },
    ({ command, root, locatedRels, values, positionals, io }) => {
      const records = new RecordRepository(root).loadAll()
      if (values.markdown && values.diff === undefined) throw new CliError("--markdown needs --diff <ref>", 2)
      if (values["link-base"] !== undefined && !values.markdown) {
        throw new CliError("--link-base needs --markdown", 2)
      }
      let result: ApplicableResult
      if (values.diff !== undefined) {
        expectArgs(command, positionals, 0)
        result = applicableToDiff(root, records, values.diff)
        if (values.markdown) {
          const changed = changedRecords(root, records, values.diff)
          formatMarkdown(changed, result, values["link-base"]).forEach((line) => io.out(line))
          return 0
        }
      } else {
        if (positionals.length === 0) throw new CliError("for needs paths or --diff <ref>", 2)
        result = applicableTo(root, records, expandPaths(locatedRels ?? [], listFiles(root)))
      }
      formatApplicable(result).forEach((line) => io.out(line))
      return 0
    },
    (values, positionals) => positionals.length > 0 && values.diff === undefined,
  ),

  show: repoCommand({}, ({ root, positionals, io }) => {
    if (positionals.length === 0) throw new CliError("show needs a slug", 2)
    const repo = new RecordRepository(root)
    positionals.forEach((slug, i) => {
      const record = repo.find(slug)
      if (!record) {
        throw new CliError(
          `no record named ${slug}; chochin search <what it's about> finds records by what they say`,
          1,
        )
      }
      if (i > 0) io.out("")
      io.out(`${record.file}:`)
      io.out(readFileSync(join(root, record.file), "utf8").trimEnd())
    })
    return 0
  }),

  refs: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1)
    refs(root, positionals[0]).forEach((m) => io.out(`${m.file}:${m.line}  ${m.text}`))
    return 0
  }),

  new: repoCommand(
    { tags: { type: "string" }, status: { type: "string" }, supersedes: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1)
      if (values.tags !== undefined) {
        throw new CliError(
          "new doesn't take --tags: write the record, then chochin set <slug> --tags, which ranks the tags against it",
          2,
        )
      }
      const repo = new RecordRepository(root)
      const words = positionals[0].split("-").filter((w) => w.length > 2 && !GENERIC_WORDS.has(w))
      const found = search(repo.loadAll(), words.join(" "), {}, Vocabulary.load(root))
        .filter((m) => m.share >= NEW_FLOOR)
        .slice(0, 5)
      const file = repo.create(positionals[0], {
        status: values.status,
        supersedes: values.supersedes,
        today: io.today,
      })
      io.out(file)
      if (found.length > 0) {
        io.out("Records that may already cover this; use or supersede one rather than add a second:")
        found.forEach(({ record }) => io.out(`  ${formatLine(record)}`))
      }
      return 0
    },
  ),

  supersede: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 2)
    new RecordRepository(root).supersede(positionals[0], positionals[1])
    io.out(`${positionals[0]} is now superseded by ${positionals[1]}`)
    return 0
  }),

  set: repoCommand(
    {
      tags: { type: "string" },
      scope: { type: "string", multiple: true },
      exemplar: { type: "string", multiple: true },
      "no-exemplars": { type: "boolean" },
    },
    ({ command, cwd, root, values, positionals, io }) => {
      if (positionals.length > 1 && (values.scope || values.exemplar)) {
        throw new CliError("--scope and --exemplar take one value each: repeat the flag for every glob or exemplar", 1)
      }
      expectArgs(command, positionals, 1)
      const repo = new RecordRepository(root)
      let vocab: Vocabulary | undefined
      let record: AdrRecord | undefined
      if (values.tags !== undefined) {
        const records = repo.loadAll()
        record = records.find((r) => r.slug === positionals[0])
        if (record) {
          vocab = Vocabulary.load(root)
          io.out(`Tags ranked for ${record.slug}, by the words of theirs it uses:`)
          vocab.formatSuggestions(vocab.suggest(record, records)).forEach((line) => io.out(`  ${line}`))
        }
      }
      const { fields, warnings } = repo.setFields(cwd, positionals[0], {
        tags: values.tags,
        scope: values.scope,
        exemplar: values.exemplar,
        noExemplars: values["no-exemplars"],
        vocab,
        record,
      })
      warnings.forEach((w) => io.err(`warn: ${w}`))
      io.out(`${positionals[0]}: set ${fields.join(", ")}`)
      return 0
    },
  ),

  deprecate: repoCommand({ reason: { type: "string" } }, ({ command, root, values, positionals, io }) => {
    expectArgs(command, positionals, 1)
    new RecordRepository(root).deprecate(positionals[0], { reason: values.reason, today: io.today })
    io.out(`${positionals[0]} is now deprecated`)
    return 0
  }),

  resolve: repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1)
    new RecordRepository(root).resolve(positionals[0], { today: io.today })
    io.out(`${positionals[0]} is now accepted; write Decision, Why, Consequences and Reuse, then run lint`)
    return 0
  }),

  lint: repoCommand({ base: { type: "string" } }, ({ command, root, values, positionals, io }) => {
    expectArgs(command, positionals, 0)
    const { errors, warnings, records } = lint(root, { base: values.base })
    errors.forEach((f) => io.err(`error  ${f.where}: ${f.message}`))
    warnings.forEach((f) => io.err(`warn   ${f.where}: ${f.message}`))
    io.out(`${records} record(s): ${errors.length} error(s), ${warnings.length} warning(s)`)
    return errors.length > 0 ? 1 : 0
  }),

  comments: repoCommand(
    { diff: { type: "string" }, why: { type: "boolean" } },
    ({ command, root, locatedRels, values, positionals, io }) => {
      let blocks: CommentBlock[]
      if (values.why) {
        if (values.diff !== undefined) throw new CliError("comments takes --diff or --why, not both", 2)
        blocks = whyComments(longComments(root, listFiles(root), 1), positionals.join(" "), commentSettings(root).whyTag)
      } else if (values.diff !== undefined) {
        expectArgs(command, positionals, 0)
        blocks = changedComments(root, values.diff)
      } else {
        const files = listFiles(root)
        blocks = longComments(root, locatedRels ? expandPaths(locatedRels, files) : files)
      }
      blocks.forEach((b) => io.out(formatBlock(b)))
      return 0
    },
    (values, positionals) => positionals.length > 0 && values.diff === undefined && !values.why,
  ),

  "tags list": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 0)
    const vocab = Vocabulary.load(root)
    vocab.errors.forEach((e) => io.err(e))
    const usage = tagUsage(new RecordRepository(root).loadAll())
    for (const t of vocab.tags.values()) {
      io.out(`${t.name}  [${usage.get(t.name) ?? 0}]  ${t.covers}  (keywords: ${t.keywords.join(", ")})`)
    }
    return vocab.errors.length > 0 ? 1 : 0
  }),

  "tags suggest": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1)
    const records = new RecordRepository(root).loadAll()
    const record = records.find((r) => r.slug === positionals[0])
    if (!record) throw new CliError(`no record named ${positionals[0]}`, 1)
    const vocab = Vocabulary.load(root)
    vocab.formatSuggestions(vocab.suggest(record, records)).forEach((line) => io.out(line))
    return 0
  }),

  "tags add": repoCommand(
    { covers: { type: "string" }, keywords: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1)
      const notes = Vocabulary.load(root).add(positionals[0], {
        covers: values.covers,
        keywords: values.keywords,
      })
      io.out(`added tag ${positionals[0]}`)
      notes.forEach((n) => io.out(`  note: ${n}`))
      return 0
    },
  ),

  "tags edit": repoCommand(
    { covers: { type: "string" }, add: { type: "string" }, remove: { type: "string" } },
    ({ command, root, values, positionals, io }) => {
      expectArgs(command, positionals, 1)
      const notes = Vocabulary.load(root).edit(positionals[0], {
        covers: values.covers,
        add: values.add,
        remove: values.remove,
      })
      io.out(`edited tag ${positionals[0]}`)
      notes.forEach((n) => io.out(`  note: ${n}`))
      return 0
    },
  ),

  "tags merge": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 2)
    const { retagged, renamed } = new RecordRepository(root).mergeTag(positionals[0], positionals[1])
    io.out(
      `${renamed ? "renamed" : "merged"} ${positionals[0]} into ${positionals[1]}; ${retagged} record(s) retagged`,
    )
    return 0
  }),

  "tags remove": repoCommand({}, ({ command, root, positionals, io }) => {
    expectArgs(command, positionals, 1)
    new RecordRepository(root).removeTag(positionals[0])
    io.out(`removed tag ${positionals[0]}`)
    return 0
  }),
} as const satisfies Record<string, CommandExecutor>

type StandaloneCommandName = keyof typeof STANDALONE_COMMANDS
type RepoCommandName = keyof typeof REPO_COMMANDS
export type CommandName = StandaloneCommandName | RepoCommandName

function isStandaloneCommand(name: string): name is StandaloneCommandName {
  return Object.prototype.hasOwnProperty.call(STANDALONE_COMMANDS, name)
}

function isRepoCommand(name: string): name is RepoCommandName {
  return Object.prototype.hasOwnProperty.call(REPO_COMMANDS, name)
}

export function isCommand(name: string): name is CommandName {
  return isStandaloneCommand(name) || isRepoCommand(name)
}

/**
 * Parses arguments and dispatches a CLI command to its standalone or repo-scoped handler.
 */
export function dispatch(command: CommandName, args: readonly string[], io: Io): number {
  if (isStandaloneCommand(command)) {
    return STANDALONE_COMMANDS[command](command, args, io)
  }
  return REPO_COMMANDS[command](command, args, io)
}
