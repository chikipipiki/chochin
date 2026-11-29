// @ts-check
import { readFileSync, realpathSync } from "node:fs"
import { join, resolve as resolvePath } from "node:path"
import { CONFIG_FILE, commentSettings, findRoot, locate } from "../core/config.mjs"
import { CliError } from "../core/errors.mjs"
import { listFiles, repoRoot } from "../core/git.mjs"
import { formatApplicable, formatLine, formatMarkdown } from "../records/format.mjs"
import { lint } from "../records/lint.mjs"
import { applicableTo, applicableToDiff, changedRecords, expandPaths, refs } from "../records/match.mjs"
import { findRecord, loadRecords } from "../records/model.mjs"
import { list, search } from "../records/search.mjs"
import { createRecord, deprecate, resolve, setFields, supersede } from "../records/store.mjs"
import { changedComments, formatBlock, longComments, whyComments } from "../scan/comments.mjs"
import { addTag, editTag, mergeTag, removeTag } from "../vocab/mutate.mjs"
import { GENERIC_WORDS } from "../vocab/stem.mjs"
import {
  assertKnownTags,
  formatSuggestions,
  loadVocabulary,
  nonKeywords,
  suggestTags,
  tagUsage,
} from "../vocab/vocabulary.mjs"
import { NEXT_STEPS, init, repoList } from "./init.mjs"

/** @typedef {{ cwd: string, out: (line: string) => void, err: (line: string) => void, today?: Date }} Io */

/** @param {string} cwd @param {string[]} paths */
function locatePaths(cwd, paths) {
  const found = paths.map((p) => {
    const at = locate(cwd, p)
    if (!at) throw new CliError(`${p} isn't inside an ADR repo (no ${CONFIG_FILE} at its git root)`, 1)
    return at
  })
  const root = found[0].root
  if (found.some((at) => at.root !== root)) throw new CliError("the paths are in different repos; run chochin once per repo", 2)
  return { root, rels: found.map((at) => at.rel) }
}

/**
 * Dispatches a parsed CLI command.
 * @param {string} command @param {Record<string, any>} values @param {string[]} positionals @param {Io} io
 * @returns {number}
 */
export function dispatch(command, values, positionals, io) {
  let cwd
  try {
    cwd = realpathSync.native(io.cwd)
  } catch {
    throw new CliError(`working directory does not exist: ${io.cwd}`, 1)
  }

  if (command === "repos") {
    if (positionals.length > 0) throw new CliError("repos takes no arguments", 2)
    const lines = repoList(cwd)
    if (lines.length === 0) throw new CliError("No git repo in this folder or the two levels below it", 1)
    lines.forEach((line) => io.out(line))
    return 0
  }

  if (command === "init") {
    if (positionals.length === 0) {
      try {
        positionals = [repoRoot(cwd)]
      } catch {
        throw new CliError("chochin init runs inside a git repo", 1)
      }
    }
    /** @type {string[]} */
    const roots = []
    const outside = []
    for (const dir of positionals) {
      try {
        roots.push(repoRoot(resolvePath(cwd, dir)))
      } catch {
        outside.push(dir)
      }
    }
    if (outside.length > 0) throw new CliError(`Not inside a git repo, so nothing was set up: ${outside.join(", ")}`, 1)
    for (const root of new Set(roots)) {
      io.out(`Setting up chochin in ${root}:`)
      init(root).forEach((line) => io.out(line))
      io.out("")
    }
    NEXT_STEPS.forEach((line) => io.out(line))
    return 0
  }

  const takesPaths = (command === "for" || command === "comments") && positionals.length > 0 && values.diff === undefined && !values.why
  const located = takesPaths ? locatePaths(cwd, positionals) : null
  const root = located?.root ?? findRoot(cwd)
  if (!root) throw new CliError(`not inside an ADR repo (no ${CONFIG_FILE} at the git root); cd into one or pass -C <dir>`, 1)

  /** @param {number} n */
  const expect = (n) => {
    if (positionals.length !== n) throw new CliError(`${command} takes ${n} argument(s)`, 2)
  }

  switch (command) {
    case "list": {
      expect(0)
      assertKnownTags(loadVocabulary(root), values.tag ?? [])
      list(loadRecords(root), { tags: values.tag, status: values.status }).forEach((r) => io.out(formatLine(r)))
      return 0
    }
    case "search": {
      if (positionals.length === 0) throw new CliError("search needs text", 2)
      const vocab = loadVocabulary(root)
      assertKnownTags(vocab, values.tag ?? [])
      const filter = { tags: values.tag, status: values.status }
      const text = positionals.join(" ")
      const found = search(loadRecords(root), text, filter, vocab)
      if (found.length === 0) io.out("No records match.")
      for (const { record, viaTags } of found) {
        io.out(formatLine(record) + (viaTags.length > 0 ? `  (via tag ${viaTags.join(", ")})` : ""))
      }
      const missed = nonKeywords(vocab, text)
      if (missed.length > 0) {
        io.out(
          `Not keywords: ${missed.join(", ")}. If you then find the record one of them meant (a hook briefing, a marker, another search), add it to that record's tag: chochin tags edit <tag> --add <word>`,
        )
      }
      return 0
    }
    case "for": {
      const records = loadRecords(root)
      if (values.markdown && values.diff === undefined) throw new CliError("--markdown needs --diff <ref>", 2)
      if (values["link-base"] !== undefined && !values.markdown) throw new CliError("--link-base needs --markdown", 2)
      let result
      if (values.diff !== undefined) {
        expect(0)
        result = applicableToDiff(root, records, values.diff)
        if (values.markdown) {
          const changed = changedRecords(root, records, values.diff)
          formatMarkdown(changed, result, values["link-base"]).forEach((line) => io.out(line))
          return 0
        }
      } else {
        if (positionals.length === 0) throw new CliError("for needs paths or --diff <ref>", 2)
        result = applicableTo(root, records, expandPaths(located?.rels ?? [], listFiles(root)))
      }
      formatApplicable(result).forEach((line) => io.out(line))
      return 0
    }
    case "show": {
      if (positionals.length === 0) throw new CliError("show needs a slug", 2)
      positionals.forEach((slug, i) => {
        const record = findRecord(root, slug)
        if (!record) throw new CliError(`no record named ${slug}; chochin search <what it's about> finds records by what they say`, 1)
        if (i > 0) io.out("")
        io.out(`${record.file}:`)
        io.out(readFileSync(join(root, record.file), "utf8").trimEnd())
      })
      return 0
    }
    case "refs": {
      expect(1)
      refs(root, positionals[0]).forEach((m) => io.out(`${m.file}:${m.line}  ${m.text}`))
      return 0
    }
    case "new": {
      expect(1)
      if (values.tags !== undefined) {
        throw new CliError("new doesn't take --tags: write the record, then chochin set <slug> --tags, which ranks the tags against it", 2)
      }
      const words = positionals[0].split("-").filter((w) => w.length > 2 && !GENERIC_WORDS.has(w))
      const found = search(loadRecords(root), words.join(" "), {}, loadVocabulary(root)).slice(0, 5)
      const file = createRecord(root, positionals[0], {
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
    }
    case "supersede": {
      expect(2)
      supersede(root, positionals[0], positionals[1])
      io.out(`${positionals[0]} is now superseded by ${positionals[1]}`)
      return 0
    }
    case "set": {
      if (positionals.length > 1 && (values.scope || values.exemplar)) {
        throw new CliError("--scope and --exemplar take one value each: repeat the flag for every glob or exemplar", 1)
      }
      expect(1)
      const records = loadRecords(root)
      const record = records.find((r) => r.slug === positionals[0])
      if (values.tags !== undefined && record) {
        const vocab = loadVocabulary(root)
        io.out(`Tags ranked for ${record.slug}, by the words of theirs it uses:`)
        formatSuggestions(vocab, suggestTags(vocab, record, records)).forEach((line) => io.out(`  ${line}`))
      }
      const { fields, warnings } = setFields(root, cwd, positionals[0], values)
      warnings.forEach((w) => io.err(`warn: ${w}`))
      io.out(`${positionals[0]}: set ${fields.join(", ")}`)
      return 0
    }
    case "deprecate": {
      expect(1)
      deprecate(root, positionals[0], { reason: values.reason, today: io.today })
      io.out(`${positionals[0]} is now deprecated`)
      return 0
    }
    case "resolve": {
      expect(1)
      resolve(root, positionals[0], { today: io.today })
      io.out(`${positionals[0]} is now accepted; write Decision, Why, Consequences and Reuse, then run lint`)
      return 0
    }
    case "lint": {
      expect(0)
      const { errors, warnings, records } = lint(root, { base: values.base })
      errors.forEach((f) => io.err(`error  ${f.where}: ${f.message}`))
      warnings.forEach((f) => io.err(`warn   ${f.where}: ${f.message}`))
      io.out(`${records} record(s): ${errors.length} error(s), ${warnings.length} warning(s)`)
      return errors.length > 0 ? 1 : 0
    }
    case "comments": {
      let blocks
      if (values.why) {
        if (values.diff !== undefined) throw new CliError("comments takes --diff or --why, not both", 2)
        blocks = whyComments(longComments(root, listFiles(root), 1), positionals.join(" "), commentSettings(root).whyTag)
      } else if (values.diff !== undefined) {
        expect(0)
        blocks = changedComments(root, values.diff)
      } else {
        const files = listFiles(root)
        blocks = longComments(root, located ? expandPaths(located.rels, files) : files)
      }
      blocks.forEach((b) => io.out(formatBlock(b)))
      return 0
    }
    case "tags list": {
      expect(0)
      const vocab = loadVocabulary(root)
      vocab.errors.forEach((e) => io.err(e))
      const usage = tagUsage(loadRecords(root))
      for (const t of vocab.tags.values()) {
        io.out(`${t.name}  [${usage.get(t.name) ?? 0}]  ${t.covers}  (keywords: ${t.keywords.join(", ")})`)
      }
      return vocab.errors.length > 0 ? 1 : 0
    }
    case "tags suggest": {
      expect(1)
      const records = loadRecords(root)
      const record = records.find((r) => r.slug === positionals[0])
      if (!record) throw new CliError(`no record named ${positionals[0]}`, 1)
      const vocab = loadVocabulary(root)
      formatSuggestions(vocab, suggestTags(vocab, record, records)).forEach((line) => io.out(line))
      return 0
    }
    case "tags add": {
      expect(1)
      const notes = addTag(root, positionals[0], values)
      io.out(`added tag ${positionals[0]}`)
      notes.forEach((n) => io.out(`  note: ${n}`))
      return 0
    }
    case "tags edit": {
      expect(1)
      const notes = editTag(root, positionals[0], values)
      io.out(`edited tag ${positionals[0]}`)
      notes.forEach((n) => io.out(`  note: ${n}`))
      return 0
    }
    case "tags merge": {
      expect(2)
      const { retagged, renamed } = mergeTag(root, positionals[0], positionals[1])
      io.out(`${renamed ? "renamed" : "merged"} ${positionals[0]} into ${positionals[1]}; ${retagged} record(s) retagged`)
      return 0
    }
    case "tags remove": {
      expect(1)
      removeTag(root, positionals[0])
      io.out(`removed tag ${positionals[0]}`)
      return 0
    }
  }
  throw new CliError(`Unknown command: ${command}`, 2)
}
