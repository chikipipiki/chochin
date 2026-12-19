/**
 * Stands in `USAGE` for the hook events and harnesses, which the adapter registry owns: `core/` names neither, and
 * the CLI fills them in with `renderUsage` where it prints the help.
 */
const HOOK_DETAILS = "<hook details>"

/** The `chochin help` text, also quoted by the session-start hook so each command is described once. */
export const USAGE = `Usage: chochin [-C <dir>] <command>

  repos                                 the git repos up to two levels below, then the one holding this
                                        folder, numbered and marked "uses chochin" or "not set up"
  init [<dir>...]                       set up the git repo holding each <dir> (default: this one):
                                        .chochin.yaml and docs/chochin/tags.yaml; never overwrites a file

  list [--tag t]... [--status s]        records, newest first (default status: accepted,undecided)
  search <text> [--tag t]... [--status s] [--all]
                                        the 10 best records (--all: every match): each word scores a
                                        title hit 3, Decision/Context/Reuse or tag keyword 2, other
                                        sections 1, times its rarity (a word in every record counts least)
  for <path>...                         records that apply to these files (scope or marker)
  for --diff <ref>                      records that apply to the changes since the merge base with <ref>
  for --diff <ref> --markdown [--link-base <url>]
                                        the PR comment: records the diff adds or changes, records that
                                        apply, stale markers; prints nothing when there are none
  show <slug>...                        a record in full, after its file path
  refs <slug>                           every in-code marker for a record
  new <slug> [--status undecided] [--supersedes <old>]
                                        write an untagged record template to docs/chochin/adr/<slug>.md, and
                                        name up to 5 records that score at least a third of what one with
                                        every slug word in every field would
  supersede <old> <new>                 mark <old> superseded by <new>, linking both sides
  set <slug> [--tags a,b] [--scope <glob>]... [--exemplar <path>[#symbol]]... [--no-exemplars]
                                        replace a record's tags, scope or exemplars, validated first;
                                        --tags prints the tag ranking and warns when none of a tag's
                                        words appear in the record
  deprecate <slug> --reason "<text>"    withdraw a record with no replacement
  resolve <slug>                        turn an undecided record into an accepted template to fill in
  lint [--base <ref>]                   validate records, tags and markers
  comments [<path>...]                  comment blocks longer than comments.max-lines (API docs skipped)
  comments --diff <ref>                 the same, for blocks with a line changed since the merge base
  comments --why [<text>]               comments starting with the why tag, filtered by every word of <text>

  tags                                  the tag vocabulary: name, record count, what it covers, keywords
  tags suggest <slug>                   tags whose name or keywords appear in a record, best first
  tags add <name> --covers "<text>" --keywords a,b
  tags edit <name> [--covers "<text>"] [--add a,b] [--remove c]
  tags merge <from> <into>              retag records from <from> to <into>; renames if <into> is new
  tags remove <name>                    delete a tag no record uses

  hook <event> [--harness <name>]       run an agent lifecycle hook on the JSON input from stdin:
${HOOK_DETAILS}

--status takes "all" or a comma list of accepted, undecided, superseded, deprecated.
--tag matches records with any of the given tags. A search term that is a tag or one of its keywords
(or a plural, -ed or -ing form of one) also finds that tag's records, counting like a Decision hit. search then names the
terms that found no tag: add one to a tag once it led you to a record another way.`

const DETAIL_INDENT = " ".repeat(40)
const DETAIL_WIDTH = 104

/** Words joined by ", " (the last by " or "), wrapped at the help's description column. */
function wrapList(words: readonly string[]): string[] {
  const parts = words.map((w, i) => (i === words.length - 1 ? w : i === words.length - 2 ? `${w} or` : `${w},`))
  const lines: string[] = []
  let line = ""
  for (const part of parts) {
    if (line && DETAIL_INDENT.length + line.length + 1 + part.length > DETAIL_WIDTH) {
      lines.push(line)
      line = part
    } else line = line ? `${line} ${part}` : part
  }
  if (line) lines.push(line)
  return lines.map((l) => DETAIL_INDENT + l)
}

/** `USAGE` with the hook events and harnesses filled in, from the adapter registry the CLI passes. */
export function renderUsage(events: readonly string[], harnesses: readonly string[], defaultHarness: string): string {
  const details = [
    ...wrapList(events),
    `${DETAIL_INDENT}(harnesses: ${harnesses.join(", ")}; default harness: ${defaultHarness})`,
  ]
  return USAGE.replace(HOOK_DETAILS, details.join("\n"))
}

const READ_COMMANDS: readonly string[] = ["search", "for", "show", "refs"]

/**
 * Extracts read-command entries from USAGE formatted with `cliCmd` for SessionStart briefings.
 */
export function readCommands(cliCmd = "chochin"): string[] {
  const entries: string[][] = []
  for (const line of USAGE.split("\n")) {
    if (/^  \S/.test(line)) entries.push([line])
    else if (/^ {3,}\S/.test(line) && entries.length > 0) entries[entries.length - 1].push(line)
    else if (line.trim() === "") entries.push([])
  }
  return entries
    .filter((e) => e.length > 0 && READ_COMMANDS.includes(e[0].trim().split(/\s+/)[0]) && !e[0].includes("--markdown"))
    .flatMap(([head, ...rest]) => [head.replace(/^  /, `  ${cliCmd} `), ...rest])
}
