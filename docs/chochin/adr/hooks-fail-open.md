---
status: accepted
date: 2026-11-29
tags: [hooks]
scope:
  - src/hooks/adapters/**
  - src/core/fs.mjs
  - src/hooks/state.mjs
exemplars:
  - {path: src/hooks/adapters/agy.mjs, symbol: agyNoopOutput}
  - {path: src/hooks/adapters/claude.mjs, symbol: main}
  - {path: src/core/fs.mjs, symbol: readTextFile}
supersedes: []
superseded-by: null
---

# A hook that fails lets the agent carry on

## Context

Hooks run on every file read, edit, shell command, invocation, and handover across repos that may have broken configs, unreadable files, transient lock contention, or invalid stdin payloads. A crashing hook would block normal engineering work.

## Decision

Every hook adapter catches all runtime errors, exits 0, and emits harness-valid no-op output (empty stdout on Claude Code; `{"decision":"allow"}` for `pre-edit`/`stop` and `{}` for other events on `agy`), and repos without `.chochin.yaml` at their git root are silent no-ops.

## Why

- Context injection is an aid, never a single point of failure for editing or reading code.
- Emitting valid JSON on `agy` satisfies strict hook response parsing instead of triggering harness parse errors.
- Per-file isolation in `readTextFile` and `loadScopedRules` prevents one malformed rule or disappearing file from aborting briefings for other files in the same tool call.
- Rejected: failing closed on hook errors or missing lock acquisition — turns any transient OS or config issue into a hard work stoppage.

## Consequences

- Hook bugs surface in tests and explicit `chochin lint` runs rather than halting live sessions.
- `withSession` throws on lock timeout so the outer adapter catches it and fails open without performing unlocked writes.

## Reuse

Wrap every new harness adapter entrypoint in a fail-open `try/catch` returning that harness's no-op output (`agyNoopOutput` in `src/hooks/adapters/agy.mjs`; silent exit 0 in `src/hooks/adapters/claude.mjs`). Use `readTextFile` in `src/core/fs.mjs` for TOCTOU-safe file reads.
