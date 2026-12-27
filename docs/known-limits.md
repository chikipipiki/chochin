# Known Limits & Trade-offs

Chochin is designed to fail open, avoid blocking normal development flows, and rely on the pre-edit pause as a deterministic safety net. The behaviors below are intentional trade-offs or harness constraints rather than bugs.

## Briefing Budget (`9,000` Characters)

- **Why `9,000` characters per hook output:** Claude Code truncates hook context above **10,000 characters** into a 2,000-character preview, while Antigravity (`agy`) truncates each injected `systemMessage` in `injectSteps` at **48 KiB (~49 KB)** (verified live on CLI `1.6.3`). Chochin caps each hook output at **9,000 characters** on both harnesses (`CLAUDE_BUDGET` and `AGY_BUDGET`) to stay safely under Claude Code's 10,000-character cutoff (preventing truncated briefings from losing records already marked shown), stay well within `agy`'s ~49 KB cap, and avoid flooding a single turn with oversized injections. Items that do not fit stay unmarked in the session queue and drain on subsequent hook calls.
- **Unbudgeted / exempt lines:** A first-write reminder keeps its record list even past the budget (naming only records not named earlier, plus `(+N named earlier)`), and `Stop` lint lines are not budgeted (only long-comment lines are budgeted).
- **Mixed shell changes:** When a shell-change message renders, its covered files are marked reminded even if part of the message was queued for lack of room. Queued items still arrive on the next hook output, and any subsequent edit pauses on unseen records.

## Shell Change Detection & Attribution

- **Working-tree attribution:** Shell changes are detected by comparing file `mtime`/`ctime` (via `git ls-files` + `lstat`) against the timestamp stored before the command ran. Changes made by another concurrent session in the same repository during that window (or during a background command's run) count as this session's, unless more than `briefing.mass-change` files changed (in which case Chochin emits one summary line and marks none of them as the session's own).
- **Filesystem & git edge cases:**
  - Deleted files are not detected.
  - `git pull`, `git merge`, and `git checkout` count every file they rewrote.
  - `chmod` and extended-attribute (`xattr`) updates from sync or security tools bump `ctime` and count as changes.
  - Files inside a moved directory (`mv dir1 dir2`) keep their existing `ctime` and are not detected.
  - Network filesystems whose clock differs from the local machine can miss or over-count files.
  - On very large repositories, listing and `lstat`ing tracked files can hit the hook timeout; hooks fail open.
- **Cross-repo `cd` / `git -C`:** A bare `cd <repo>` or `git -C <repo>` (no slash) into a repository the session has not touched yet, started from a directory outside any git repo, receives no pre-command timestamp; that first shell write goes unchecked.
- **Background commands & `Stop`:** A background command with no `Stop` after it ends is never compared. A shell-change message queued by a non-blocking `Stop` is never delivered if the session ends there (lint and the comment check still inspect the files).

## Shell Command & Output Parsing

- **Common forms only:** Shell parsing does not expand variables, command substitutions, aliases, or shell options (`globstar` in bash, `nullglob`, `failglob`). Recursive `**/` globs expand across subdirectories only when the hook's `SHELL` is `zsh`. A quoted word is taken literally; a partially quoted word (`src/"x"*.ts`) is also taken literally without glob expansion. The pre-edit pause is the backstop for anything shell parsing misses.
- **Allow-list & searches:**
  - `git diff --exit-code` counts as a read; content commands outside the allow-list (`zcat`, `view`, custom aliases) do not.
  - Multi-file searches (`grep`, `rg`, `git grep`) and bare `git diff` read only files named in their output (and name matching records without summaries on both harnesses); with `-h` / `--no-filename`, every named file counts once a non-error line prints.
  - A record file counts as read only when viewed whole (`Read`, `cat`, or `chochin show`, including `node "<bundle>" show` in PowerShell) by a command that succeeded — a search hit, `head`, or failed `show` leaves the first edit under it paused.
  - Broad-scope records (over `briefing.broad-files`) are briefed on whole-file read by default (`briefing.broad-on-read: all`, ordered after narrower records). When configured to `keywords` (when the file has no matching tag keywords) or `skip`, they wait for the pre-edit pause or shell-change check instead.
- **PowerShell (Windows):** PowerShell reads do not parse command stdout or expand wildcards. `git grep`, bare `git diff`, `Select-String -Path src/*.ts`, and `Get-Content src/*.ts` brief nothing there; only explicitly named file paths count.

## Claude Code Specifics

- **Rejected edits:** An edit rejected by the user at the permission prompt is still recorded as the session's file (it is noted at `PreToolUse`, which cannot see the prompt outcome), so `Stop`'s comment check may inspect a file the session never wrote. An edit paused by Chochin that is never retried is not noted.
- **Failed shell calls:** Timed-out calls are recognized by Claude Code's `Command timed out after` error text, and long `error` strings are middle-truncated; files past the cut wait for the pre-edit pause.
- **Native `.claude/rules` loading:** One-file `cat`, `head`, and line-range `sed -n` commands without pipes or output redirects (including input redirects like `cat < file`) are left to Claude Code's native rule loader. One-file `tail`, `less`, piped views, and PowerShell `Get-Content` receive Chochin's compact rule line.
- **Compaction & rewind:**
  - After a compaction, Chochin keeps natively loaded rules marked as seen even though Claude Code re-attaches only rules matching the compaction's file references (up to five files); a dropped rule is not re-briefed on a later grep or heredoc until a direct `Read` or `Edit` loads it natively again.
  - `/rewind` keeps the same `session_id` and fires no hook, so briefings from rewound turns stay marked seen until a compaction.

## Antigravity (`agy`) Specifics

- **Truncated `run_command` output:** Chochin strips `agy`'s `Duration:` prefix (async commands) and `>10 KB` truncation preview banner before parsing `Command exited with code N.` / `Command output:`. Files appearing past `agy`'s 10 KB output cut remain unbriefed until the pre-edit pause.
- **Denied or rejected `run_command`:** A `run_command` denied by `PreToolUse` or rejected at the interactive permission prompt fires no `PostToolUse`, so its held start time clears on the next idle `Stop`.
- **Compaction & rewind:** Neither `/compact` nor `/rewind` fires a hook on `agy` (and `/compact` does not reduce `PreInvocation.initialNumSteps`), so `shown` state persists across both.
