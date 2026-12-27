# Hook Messages Reference

Every message Chochin injects into an agent session, when it fires, whether it blocks, and the exact wording emitted by the current codebase.

> **Delivery note:** On **Claude Code**, read briefings, first-write reminders, and shell-change messages arrive inline on `PostToolUse` / `PreToolUse` / `PostToolUseFailure`. On **Antigravity (`agy`)**, non-blocking messages queue and flush as a `<system_message>` on the next `PreInvocation`. Every output shares a single character budget (`9,000` chars); items that don't fit stay queued unmarked until the next opportunity.

## Overview

| # | Message | Trigger | Blocks? | Frequency | Source |
|---|---|---|---|---|---|
| 1 | Session orientation | `SessionStart` / `SubagentStart` / post-compaction | No | Once per session (and after compaction) | `src/hooks/engine.ts` (`onSessionStart`) |
| 2 | ADR & stale-marker read briefing | File read (`read_file`, `Read`, `cat`, `sed -n`, `git show`, …) | No | Once per unseen ADR / stale marker | `src/hooks/sources/adr.ts` (`render`) |
| 3 | Search "named only" list | Content search (`Grep`, `grep`, `rg`, `git grep`) | No | Once per unlisted ADR (leaves ADR unseen) | `src/hooks/sources/adr.ts` (`render`) |
| 4 | Status guidance (`accepted` / `undecided`) | First ADR briefing of each status | No | Once per agent per status (resets on compaction) | `src/hooks/sources/adr.ts` (`render`) |
| 5 | Scoped rules (full / partial / oversized) | File read matching `.claude/rules` or `.agents/rules` | No | Once per unseen rule (or compact once + full once) | `src/hooks/sources/rules.ts` (`render`, `compact`) |
| 6 | Edit pause | First edit (`Edit` / `Write` / `edit_file`) with unseen ADR or stale marker | **Yes, once** | Once per unseen ADR / stale marker | `src/hooks/sources/adr.ts` (`render`, `mode: "edit"`) |
| 7 | First-write reminder | First edit/shell-write to a file whose ADRs are already seen | No | Once per file (skipped if all ADRs were already named on an earlier write) | `src/hooks/engine.ts` (`NoteSource.render`) |
| 8 | Shell-change briefing | Shell command modifies `<= briefing.mass-change` files with unseen ADRs | Claude `PostToolUse`: **Yes**; `agy` / `PostToolUseFailure` / background: No | Once per unseen ADR | `src/hooks/engine.ts` (`renderShellChange`) |
| 9 | Shell mass-change notice | Shell command changes `> briefing.mass-change` files (default `30`) | No | Once per mass-change comparison | `src/hooks/engine.ts` (`massChange`) |
| 10 | Handover lint check | `Stop` with dirty opted-in repo and `chochin lint` errors | **Yes** | Until lint passes (once per turn key on `agy`) | `src/hooks/checks/lint.ts` |
| 11 | Handover long-comment check | `Stop` with long comments (`> comments.max-lines`) in/near session's changed files | **Yes** | Once per comment block per session | `src/hooks/checks/comments.ts` |

---

## Exact Templates & Examples

Placeholders: `<cli>` = `chochin` (or `node "<bundle>"` when not on `PATH`), `<skill>` = `maintain` (or `chochin:maintain`), `<records>` = `docs/chochin/adr`.

### 1. Session Orientation (`SessionStart`)

**Single repo** (adds a nested-repos list if opted-in child repos exist below it):

```text
This repo keeps its architecture decisions as records in <records>/ (chochin). Proceed normally with the user's task — hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front.
Only query proactively with `<cli> search <topic>` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question — never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the <skill> skill.
Targeted read commands (`<cli> help` lists every command):
  <cli> search <text> [--tag t]... [--status s] [--all]  ...
  <cli> for <path>...                                    ...
  <cli> for --diff <ref>                                 ...
  <cli> show <slug>...                                   ...
  <cli> refs <slug>                                      ...
```

**Multi-repo workspace:**

```text
These repos keep their architecture decisions as records (chochin). Applicable records and path-scoped rules are briefed automatically as you read or edit files:
  <repo-label>: records in <records>/
Proceed normally with the user's task — hooks automatically brief you on applicable ADRs and scoped rules as you read or edit files; do not list or pre-read all records up front. Only query proactively with `<cli> -C <repo> search <topic>` before introducing a new mechanism or pattern outside files you have opened (an accepted record means follow it; an undecided record is an open question — never treat it as settled). Recording, superseding, resolving, or deprecating ADRs goes through the <skill> skill.
Targeted read commands, run as `<cli> -C <repo> <command>` (`<cli> help` lists every command):
  ...
```

**Non-PATH alias line** (appended only when `chochin` is not on the agent's `PATH`):

```text
`chochin` is not a command in this shell: wherever chochin's output or the <skill> skill says `chochin <args>`, run `<cli> <args>`.
```

---

### 2. ADR & Stale-Marker Read Briefing

Header (`what` is `what you just read`, or `files read earlier` when flushed from an inline harness's queue):

```text
Records that apply to <what> (told once; open `<slug>.md` or run `<cli> show <slug>` only if you need the full record):
  <slug>  [<status>]  <title> — <decision>  (<reasons>)
  stale marker <file>:<line> names <slug> (<superseded by next | status>); migrate it while you're here
```

Example:

```text
Records that apply to what you just read (told once; open `<slug>.md` or run `chochin show <slug>` only if you need the full record):
  signed-cookies-bind-cookie-name-in-mac-input  [accepted]  Signed cookies bind cookie name in MAC input — Sign `<name>\xFF<value>` with HMAC-SHA256 so a cookie cannot be replayed under another name.  (scope src/utils/cookie.ts)
```

---

### 3. Search "Named Only" List

Used when a content search (`Grep`, `grep`, `rg`, `git grep`) alone pulled in an ADR by scope (no whole-file read and no in-code marker hit). Leaves the ADR itself unseen so a later whole read tells the summary and a blind edit still pauses.

Header (`what` is `your search printed lines of`, or `a search printed lines of earlier` when queued):

```text
Records that apply to the files <what>, named only (reading a file whole briefs it, and the first edit under it pauses with it; `<cli> show <slug>` if needed):
  <slug>  [<status>]  <title>
```

---

### 4. One-Time Status Guidance

Appended after the first briefing that includes an `accepted` or `undecided` record (not repeated until after compaction):

- **Accepted:**
  ```text
  Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (<skill> skill).
  ```
- **Undecided:**
  ```text
  An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is `<cli> resolve` (<skill> skill).
  ```

---

### 5. Scoped Rules (`.claude/rules`, `.agents/rules`)

Header (`what` is `what you just read` or `files read earlier`):

```text
Rules that apply to <what> (each is told once):
```

Per-rule entry:

- **Full rule** (direct whole-file read when the harness did not load the rule natively):
  ```text
  --- <file>
  <body>
  ```
- **Partial / shell read** (compact; a later whole read still delivers the full body once):
  ```text
  --- <file>: <title> (read this rule file before changing what it covers)
  ```
- **Oversized rule** (body alone exceeds the single-output budget):
  ```text
  --- <file>: <title>
  (Too long to brief here: read this rule file.)
  ```

---

### 6. Pre-Edit Pause (Blocking Once)

Fires on `PreToolUse` when editing a file that has at least one unseen ADR or stale marker (e.g., a file edited without reading it whole first, records only named by a search, or broad records deferred by `briefing.broad-on-read: keywords | skip`):

```text
Edit paused once: read the records that apply to <file> (open `<slug>.md` or run `<cli> show <slug>` only if you need the full record), then send the edit again, changed if it needs to be. These won't pause an edit again this session (`<cli> for <path>` lists them).
  <slug>  [<status>]  <title> — <decision>  (<reasons>)
```

---

### 7. First-Write Reminder (Non-Blocking)

Fires once per file on its first edit/shell-write when all applicable ADRs are already seen. Names only records not yet named in an earlier reminder for this agent and counts the rest (omitted entirely if zero new records remain):

```text
<file>: records in force: <slug> (<title>), <slug2> (<title2>; undecided) (+<N> named earlier).
```

---

### 8. Shell-Change Briefing

Fires when a shell command modifies `<= briefing.mass-change` files that have unseen ADRs or stale markers (`command` is `your shell command` or `your background shell command`):

- **Blocking (Claude Code `PostToolUse`):**
  ```text
  Records you haven't seen yet apply to <files>, which changed while <command> ran (open `<slug>.md` or run `<cli> show <slug>` only if you need the full record):
    <ADR / stale marker lines>
  If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.
  ```
- **Non-blocking (`agy`, `PostToolUseFailure`, background/queued):**
  ```text
  <files> changed while <command> ran; these records apply (open `<slug>.md` or run `<cli> show <slug>` only if you need the full record):
    <ADR / stale marker lines>
  If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.
  ```

---

### 9. Shell Mass-Change Notice

Fires instead of per-file ADRs when a shell command changes more than `briefing.mass-change` files (default `30`). No ADRs are marked shown and the files are not added to the session's file list:

```text
<N> files changed while your command ran, probably another session; `<cli> for <path>` if any are yours.
```

---

### 10. Handover Checks (`Stop`)

Only these checks block `Stop` (shell-change messages alone are queued and never block `Stop`).

- **Lint errors (`src/hooks/checks/lint.ts`):**
  ```text
  <cli> lint found <N> error(s)<where>. Fix them before finishing; broken scope or exemplars are fixed with <cli> set, never by hand (<skill> skill):
    <where>: <message>
  ```
- **Long comments (`src/hooks/checks/comments.ts`):**
  ```text
  <N> comment(s) longer than <max-lines> lines in or near your changes<where>. Classify each one by <the comment rule in <rule> | the repo's comment rule> before finishing (<skill> flow 7, Long comment):
    <file>:<start>-<end> (<lines> lines): <preview>
  ```
