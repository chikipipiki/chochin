---
name: maintain
description: Maintain Architecture Decision Records (ADRs) with the chochin CLI — use when a design decision is settled, when a requested change contradicts an accepted ADR, when an undecided ADR is resolved, when code pointers move/rename/delete, when chochin lint fails, when Stop flags a long comment, when search reports unmapped keywords, or when asked to record, supersede, resolve, or deprecate an ADR.
---

# Maintaining decisions

Each `<slug>.md` in the records folder (`records:` in `.chochin.yaml`, `docs/chochin/adr` by default; tag vocabulary in `tags:`, `docs/chochin/tags.yaml` by default) records a
settled decision or an open question, and `chochin` does every piece of bookkeeping (throughout this skill,
`chochin` refers to the `<chochin>` CLI command provided at session start, or `chochin` on `PATH`; with neither,
`node "<this skill's folder>/../../lib/chochin.mjs"`). **You
write prose; the tool writes everything else.** Statuses, rules and format are in [reference.md](reference.md);
the flags are in `chochin help`. Don't read the tool's source to learn it: this skill, its reference and the
help are the reference.

**The record is the one place a decision lives.** Other docs point at it; they never restate it.

## Which flow

| Moment | Flow |
|---|---|
| A decision was just settled, and someone would plausibly reinvent or undo it | 1 Record |
| A requested change contradicts an accepted record | 2 Supersede, after asking |
| An undecided record's question is decided | 3 Resolve |
| What a record governs is gone, with no replacement | 4 Deprecate |
| You moved, renamed or deleted a file a record points at, or lint reports a broken scope or exemplar | 5 Repair pointers |
| You wrote code that enforces a recorded decision | 6 Marker |
| The Stop hook flagged a long comment in or near your changes | 7 Long comment |
| `search` listed a word under "Not keywords", and you then found the record it meant another way | 8 Keyword |

**Is it an ADR?** Would someone plausibly reinvent or undo it? Enforce mechanical rules with a linter or test whenever possible; keep an ADR when the **why** would otherwise be lost and someone might disable or work around the check. A one-spot reason is a `WHY:` comment, not an ADR. When the repo says where knowledge goes, follow it; otherwise:

| What it is | Where it goes |
|---|---|
| A settled architecture or mechanism choice (a real alternative someone could reinvent or undo, or the *why* behind an enforced invariant/lint rule) | An ADR in `docs/chochin/adr/` (`undecided` when the choice isn't settled) |
| Universal standards, design principles, or repo-wide hard invariants | Always-on rules (`AGENTS.md`, `.agents/rules/`, or `.claude/rules/` without glob scope) |
| An area-specific convention or path-scoped hard stop (with no mechanism fork) | Path-scoped rule (`.agents/rules/` with `trigger: glob` or `.claude/rules/` with `paths:`) |
| A multi-step procedure or workflow | A skill |
| A one-spot non-obvious reason (library workaround, subtle local constraint) | A `WHY:` comment in code |
| History ("used to…") or what the code already shows | Nowhere (git + code) |

A convention that hides a mechanism choice (which library, which shared component) is two pieces: the
choice is a decision, the rest is a convention.

## The flows

**1 Record.**
0. Check that it's an ADR, even when the user asked for one: apply **Is it an ADR?** above. If it's a
   convention, a procedure or a one-spot reason, say where it belongs and ask before writing anything.
1. `chochin search <what it does>` and `chochin for <paths it governs>`: if a record covers it, use or
   supersede that one. If an undecided record asks the question you just settled, that's flow 3, not a new
   record.
2. `chochin new <slug>`. The slug names the rule and never changes. If it lists records that may already
   cover this, read them before writing: use, supersede or resolve one instead.
3. Write the sections (rules below), replacing the template's guidance comments. Edit only below the
   frontmatter's closing `---`.
4. `chochin set <slug> --tags a,b`, unpiped (`| tail` cuts the ranking). Choose by what each tag
   covers, not by its name:
   - The ranking only knows keywords: also check `covers` for a concern the record has with no
     matching word.
   - A tag the user names goes through the ranking like any other: if a higher-ranked tag fits
     better, or its covers doesn't match the record, say so and ask.
   - A warning that none of a tag's words appear in the record means the vocabulary lacks the record's phrasing, not necessarily that the tag is wrong. Never drop a fitting tag to silence the warning, and never stuff keywords into the record: add a word the record already uses to the tag (`chochin tags edit <tag> --add <word>`); if you can't name one, check whether another tag fits better.
   - If no tag covers it, propose a new tag (name, covers, keywords) and ask before
     `chochin tags add`. While it waits, leave the record untagged: the Stop hook reports the lint
     error once; answer it by saying the record waits on the user, not by setting a tag.
5. `chochin set <slug> --scope <glob> [--scope <glob>]… --exemplar <path>#<symbol> [--exemplar …]…`.
6. `chochin lint`.

**2 Supersede.** Stop and ask first: name the record, quote its Decision, say what the change breaks, and
offer to supersede it. Only on a yes: `chochin new <new-slug> --supersedes <old>`, restate everything from
the old record that still holds (there's no "amends"), finish as in flow 1, then migrate the old record's
markers (`chochin refs <old>`).

**3 Resolve.** The question's record becomes the decision, in place: same file, same slug, so the links
and markers that already point at it keep working. Never `new` a record for it. `chochin resolve <slug>`
keeps Context and adds empty Decision, Why, Consequences and Reuse; Options and Current state move to a
closing `## Options considered`. Write the new sections, retitle the record as the decision, then
`set --scope` and `lint`. The files Current state lists under the options that lost now break the record:
add them to the scope so a reader is briefed before copying them, say in Consequences what migrating them
takes, and either migrate them in this change or report them as debt in your handover.

**4 Deprecate.** `chochin deprecate <slug> --reason "<why it no longer applies>"`, then `chochin refs <slug>`
and remove its markers.

**5 Repair pointers.** `chochin set <slug> --scope <glob> [--scope <glob>]… --exemplar <path>#<symbol> [--exemplar …]…`, then `lint`.
Each flag replaces that whole list, so pass every entry, not only the changed one. If nothing the record
governs exists any more, it's flow 4.

**6 Marker.** One line at the enforcement point, where a reader would "fix" or reinvent the behavior:
`// ADR <slug>: <one-line why>` in the file's comment syntax, with the repo's `marker:` word in place of `ADR`
if `.chochin.yaml` sets one. Never at call sites.

**7 Long comment.** The rule is the prose `comments.rule` names in `.chochin.yaml`; the same `comments:` block sets
the line limit, the why tag (`WHY:` unless it says otherwise) and the exemptions. For each flagged comment:
1. `chochin search <what the comment reasons about>` and `chochin comments --why <terms>`.
2. Pick one:
   - **Bad** (history, or restates the code): drop it. Rewrite only when a non-obvious why survives once
     the history is gone, and that why goes through the outcomes below. Shortening a comment doesn't
     classify it.
   - **An ADR covers it:** replace it with that record's marker (flow 6). If the marker is already nearby,
     drop the comment.
   - **A new cross-cutting why:** record it (flow 1) and replace the comment with its marker. In your
     handover, name each record you added: slug, Decision, and the `file:line` it came from. The PR review
     accepts or rejects it.
   - **A local why**, with no hit in step 1: keep it, and start its first line with the why tag so the next
     search finds it.

   The same reasoning in a why-tagged comment elsewhere means it isn't local: record it (flow 1) and point
   both places at it.

**8 Keyword.** Tags exist so that any phrasing finds the record: a search word that is a tag's keyword
finds every record with that tag. When your word missed and you found the record another way (a hook
briefing, a marker, `chochin for`, another search), teach the vocabulary that word:
1. Of that record's tags, pick the one whose `covers` the word means. If none does, add nothing.
2. `chochin tags edit <tag> --add <word>`. One word, one tag.
3. Name it where the change is reviewed: in a spec awaiting sign-off, propose it there and add it after;
   otherwise in your handover (`idp → auth, found via
   unified-auth-schemes`).

Don't add a word that names a whole area rather than the tag's concern (`page`, `admin`, `api`, `system`),
a word for something no record covers (nothing was found), or a typo. The tool refuses generic words and
skips a word that already finds the tag.

## Writing the sections

- **The title** states the rule ("API responses live in the query cache; client stores hold only unsaved
  form state"), not the topic ("Server state"). An undecided record's title is its question.
- **Current state** (undecided) has one bullet per option the code follows, each naming the files that follow
  it. When the record is resolved, the bullets of the options that lost are the migration list.
- **Decision** states what was decided in a few short sentences someone can apply directly (sentence 1 is the
  summary line). State the rule, not a narrow coding idiom unless that idiom is itself the rule, and don't
  leave a binding requirement only in `Consequences` or `Reuse`. If you inferred more ("so the worker must
  retry too"), that's a question for the user, not a sentence in the record.
- **Why** gives the reasons the user gave or the code shows; each rejected alternative gets one line. A
  reason the user didn't give and the code doesn't show is yours: name it as yours in your handover.
- **Consequences** says what follows, including the costs.
- **Reuse** names what a fresh session would build from scratch, and what to use instead.
- **Exemplars** are the 1–3 pieces of code to copy, not an inventory. Scope is only the paths where the rule
  applies (not wider parent folders whose siblings don't share it), plus any path a Reuse or Consequences
  bullet tells what to do: a change there is briefed only if its path is in scope.
- **Write the present.** No ticket numbers (`PROJ-123`), commit hashes, dates or "before X / used to". A
  design that was replaced goes in Why as a rejected alternative, in the present tense ("Rejected: a shared
  regex router: every new endpoint needs another regex rule").

## The record is the one place

- The list of open decisions is `chochin list --status undecided`. A doc that needs the list points at that
  command, so recording or resolving a record needs no list edit.
- A doc that states a decision's status ("open", "under evaluation") gets a one-line pointer to the record
  instead.
- Don't copy the decision into wiki pages, READMEs or other skills. If they now contradict it, list them in
  your report and leave them.

## Briefings from the hooks

Hooks show the records that apply to files you read, and pause your first write under a record you haven't
seen. A file changed while your shell command ran gets the same check after the command runs ("… changed while your
shell command ran"): check the change against those records, and fix it if it contradicts one. If your command did
not change a file (another session or tool in this worktree did), say so in one line and carry on. An accepted record is a
constraint: follow it, or stop and ask (flow 2). The hooks say so once; after that, each record's line names its
status (`[accepted]`, `[undecided]`), and this section is what it means. A scoped rule found by a shell read or a
Grep is named by its path and title: read that file before changing what it covers. Lint errors at the end of your
turn mean flow 5, or a section left empty.

An undecided record is an open question. A change that builds one of its options settles it, even when the
request names only the outcome ("make changing a plan update quotas", not "recalculate every account"). Stop
before writing code: lay out the options as they apply to the request, recommend one, and ask. On a yes,
resolve it (flow 3), then build. Never edit the record to describe the option you're building; a decision
goes through `resolve`.

## Red flags

| Thought | Reality |
|---|---|
| "The path changed, a quick `sed` on the frontmatter fixes lint." | `chochin set`. Frontmatter is never edited by hand, by any tool: `sed`, heredoc, or editing/writing files directly. |
| "I'll read `lint.ts` to see what it checks." | `chochin lint` names each failure. |
| "The user surely meant this too, I'll put it in the Decision and flag it." | Ask. The Decision holds what was decided, nothing more. |
| "The wiki still says it's open, I'll update every mention." | Point the status lists at the record; report the rest. |
| "The user asked for this change, so the ADR is out of date." | The ADR stands until someone supersedes it. Ask. |
| "Trim it under the line limit and the hook is satisfied." | The line count only picks what to look at. A short comment that restates the code is still bad. |
| "Add the why tag so the hook stops flagging it." | The hook flags tagged comments too. The tag only makes a kept reason findable. |
