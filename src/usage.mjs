// @ts-check
/** The `chochin help` text, also quoted by the session-start hook, so a command is described in one place. */
export const USAGE = `Usage: chochin [-C <dir>] <command>

  repos                                 the git repos up to two levels below, then the one holding this
                                        folder, numbered and marked "uses chochin" or "not set up"
  init [<dir>...]                       set up the git repo holding each <dir> (default: this one):
                                        .chochin.yaml, tags.yaml, tools/chochin.mjs, and in .claude/settings.json
                                        Bash(chochin:*) and the install nudge; never overwrites a file. Run in
                                        a folder holding them, it also gives the folder those two settings
  vendor                                replace tools/chochin.mjs with this version of chochin

  list [--tag t]... [--status s]        records, newest first (default status: accepted,undecided)
  search <text> [--tag t]... [--status s]
                                        records ranked by title, Decision/Context or tag keyword, then body hits
  for <path>...                         records that apply to these files (scope or marker)
  for --diff <ref>                      records that apply to the changes since the merge base with <ref>
  for --diff <ref> --markdown [--link-base <url>]
                                        the PR comment: records the diff adds or changes, records that
                                        apply, stale markers; prints nothing when there are none
  show <slug>...                        a record in full, after its file path
  refs <slug>                           every in-code marker for a record
  new <slug> [--status undecided] [--supersedes <old>]
                                        write an untagged record template to docs/adr/<slug>.md, and name
                                        the records its slug's words already find
  supersede <old> <new>                 mark <old> superseded by <new>, linking both sides
  set <slug> [--tags a,b] [--scope <glob>]... [--exemplar <path>[#symbol]]... [--no-exemplars]
                                        replace a record's tags, scope or exemplars, validated first;
                                        --tags prints the tag ranking and refuses a tag none of whose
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

  hook <name>                           run a Claude Code hook on the JSON input from stdin:
                                        session-start, pre-edit, post-read, stop or nudge

--status takes "all" or a comma list of accepted, undecided, superseded, deprecated.
--tag matches records with any of the given tags. A search term that is a tag or one of its keywords
(or a plural, -ed or -ing form of one) also finds that tag's records, counting like a Decision hit. search then names the
terms that found no tag: add one to a tag once it led you to a record another way.`

/** The commands that read the records, quoted from USAGE, each with its description lines. */
const READ_COMMANDS = ["list", "search", "for", "show", "refs"]

/** USAGE's entries for the read commands, as printed by `chochin help`. */
export function readCommands() {
  /** @type {string[][]} */
  const entries = []
  for (const line of USAGE.split("\n")) {
    if (/^  \S/.test(line)) entries.push([line])
    else if (/^ {3,}\S/.test(line) && entries.length > 0) entries[entries.length - 1].push(line)
    else if (line.trim() === "") entries.push([])
  }
  return entries
    .filter((e) => e.length > 0 && READ_COMMANDS.includes(e[0].trim().split(/\s+/)[0]) && !e[0].includes("--markdown"))
    .flat()
}
