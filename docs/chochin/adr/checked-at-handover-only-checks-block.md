---
status: accepted
date: 2026-12-21
tags: [quality, hooks]
scope:
  - src/records/lint.ts
  - src/scan/**
  - src/hooks/engine.ts
  - src/hooks/checks/**
  - .github/workflows/ci.yml
exemplars:
  - {path: src/scan/markers.ts, symbol: scanAllMarkers}
  - {path: src/scan/comments.ts, symbol: changedComments}
  - {path: src/hooks/engine.ts, symbol: onStop}
supersedes: [checked-at-handover-comments-in-own-files]
superseded-by: null
---

# Lint runs at agent handover and in CI; the handover comment check looks only at the session's own files, and only the checks block a `Stop`

## Context

Broken ADR scopes, stale markers, and unclassified long comments need to be caught before work lands, without slowing down mid-task commits or timing out on large monorepos during agent handover. Several agents often work in one worktree, so its uncommitted changes are not all the handing-over session's, and a shell command's comparison can find many files another session changed. A `Stop` block forces a turn that re-reads the whole context.

## Decision

At each `Stop`, the hook first compares the shell commands no post hook compared (those that ran in the background and have since ended, on Claude Code, and calls cut off before their post hook, such as a cancelled command), adding the files they changed to the session's own unless they are more than `briefing.mass-change`. When an agent hands back a dirty repo, the `Stop` hook runs `chochin lint` over the whole repo and the optional long-comment check only on the files this session wrote (edit tools, shell changes and ended background commands), blocking once per turn; only these checks block: the compared commands' records are told in that block when it blocks and at the next tool call (on `agy`, its next `PreInvocation`) otherwise. CI runs `npx chochin lint --base origin/<base branch>` on pull requests (so a deleted or renamed slug and a changed Decision are caught too), and full-repo marker scanning uses `git grep -n -I` over tracked files plus JS scanning only for untracked files.

## Why

- Checking at handover lets agents commit freely while ensuring broken pointers, and long comments near the changes they hand back uncommitted, are resolved before finishing; a comment the agent already committed is left to review.
- Accelerating `scanAllMarkers` with native `git grep` avoids synchronously reading tens of thousands of tracked files in large monorepos while preserving exact JS regex matching and `isScanned` filtering.
- Checking long comments only on changed lines or within `comments.near` lines (skipping `why-tag` blocks that are only near a change) classifies comments incrementally without noisy repo-wide sweeps.
- Limiting the comment check to the session's own files keeps an agent from being sent to classify comments other agents wrote in the same worktree; lint stays repo-wide because a broken record or marker breaks every session.
- Rejected: blocking a `Stop` to tell shell changes alone — Claude Code's `additionalContext` at `Stop` also continues the turn, so the forced turn saves nothing over telling them at the next tool call.
- Rejected: git pre-commit hooks — require per-clone installation and interrupt human/agent WIP commits.
- Rejected: reading every tracked file in JS on `Stop` — exceeds the 30-second hook timeout on large monorepos.
- Rejected: checking every changed comment in the worktree — flags comments the handing-over session never wrote.

## Consequences

- The checks block only at a handover; each adapter maps what its harness reports (Claude Code's `stop_hook_active`; `agy`'s `continuationActive`, or `executionNum > 0` only when `continuationActive` is absent, and a `terminationReason` other than `NO_TOOL_CALL` as no handover) and adds a turn key where its harness gives one (Claude Code's `prompt_id`, `agy`'s `lastUserInput`). Both flags are set after any Stop hook's continuation, not only chochin's, so the engine reads the flag only when there is no turn key: with one, a per-edit-reset `lastStopBlock` signature over the turn and its dirty repos stops a repeat block instead, so errors are never blocked and a turn blocks once, whoever continued it (another Stop hook, `/goal`), and again only after a new write. On `agy`, `IsDaemon: true` keeps `fullyIdle: true`, so `fullyIdle: false` marks active subagents or non-daemon background tasks and is treated as no handover (it does not block, and keeps cut-off calls uncompared since one may still be running). Shell changes alone never block a `Stop`: one whose checks do not block (or that may not block) still notes the files ended and cut-off commands changed and queues their message for the next tool call (on `agy`, its next `PreInvocation`), since a forced turn that only delivers it saves nothing; a session that ends there never sees that message, while lint and the comment check still see the files.
- Unborn-`HEAD` repos fall back to treating all working-tree files as changed so initial-commit sessions still get comment checks.
- The `Stop` output keeps within the hook budget: the lint lines first (whole), then the long-comment lines while they fit (those that don't fit are not flagged and wait for the next `Stop`), then the shell-change messages in what is left (the rest queued for the next tool call; on `agy`, its next `PreInvocation`).
- A session with no recorded files in a dirty repo gets no comment check there; files written outside the hooks' view (another tool, a person) are only linted.
- On `agy`, files written by a subagent propagate to the parent session via `rootConversationId` / `parentSessionKey` for the parent's `Stop` check while each subagent's own `Stop` checks only its own files.
- Shell changes are attributed by change time (a listed file's mtime or ctime at or after the command started), so a file another agent changes during the same shell call, or a `git pull` rewrites, counts as this session's, and a deleted file is not counted; for a background command the window is the whole time it ran. The message therefore says the files changed while the command ran, not that the agent changed them, and tells an agent whose command did not change a file to say so in one line and carry on. A comparison that finds more files than `briefing.mass-change` adds none of them to the session's own, so the comment check skips them; lint still runs.

## Reuse

Use `HookEngine.onStop` in `src/hooks/engine.ts`, pluggable `StopCheck`s (`LintStopCheck`, `LongCommentStopCheck`) in `src/hooks/checks/`, `noteFiles` in `src/hooks/state.ts`, `lint` in `src/records/lint.ts`, `scanAllMarkers` in `src/scan/markers.ts`, and `changedComments` (with its `only` file list) in `src/scan/comments.ts`.
