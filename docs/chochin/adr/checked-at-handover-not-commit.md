---
status: superseded
date: 2026-11-29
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
supersedes: []
superseded-by: checked-at-handover-comments-in-own-files
---

# Validation and near-change comment checks run at agent handover and CI, accelerated with git grep

## Context

Broken ADR scopes, stale markers, and unclassified long comments need to be caught before work lands, without slowing down mid-task commits or timing out on large monorepos during agent handover.

## Decision

The `Stop` hook runs `chochin lint` and optional near-change long-comment checks when an agent hands back a dirty repo (blocking once per turn), CI runs `npx chochin lint` on pull requests, and full-repo marker scanning uses `git grep -n -I` over tracked files plus JS scanning only for untracked files.

## Why

- Checking at handover lets agents commit freely while ensuring broken pointers and long comments near changes are resolved before finishing.
- Accelerating `scanAllMarkers` with native `git grep` avoids synchronously reading tens of thousands of tracked files in large monorepos while preserving exact JS regex matching and `isScanned` filtering.
- Checking long comments only on changed lines or within `comments.near` lines (skipping `why-tag` blocks that are only near a change) classifies comments incrementally without noisy repo-wide sweeps.
- Rejected: git pre-commit hooks — require per-clone installation and interrupt human/agent WIP commits.
- Rejected: reading every tracked file in JS on `Stop` — exceeds the 30-second hook timeout on large monorepos.

## Consequences

- `agy` guards `Stop` on `fullyIdle !== false`, `terminationReason === "NO_TOOL_CALL"`, `!continuationActive`, and a per-edit-reset `lastStopBlock` signature so read-only turns and errors are never blocked.
- Unborn-`HEAD` repos fall back to treating all working-tree files as changed so initial-commit sessions still get comment checks.

## Reuse

Use `HookEngine.onStop` in `src/hooks/engine.ts`, pluggable `StopCheck`s (`LintStopCheck`, `LongCommentStopCheck`) in `src/hooks/checks/`, `lint` in `src/records/lint.ts`, `scanAllMarkers` in `src/scan/markers.ts`, and `changedComments` in `src/scan/comments.ts`.
