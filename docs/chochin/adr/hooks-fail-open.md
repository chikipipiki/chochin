---
status: accepted
date: 2026-11-29
tags: [hooks]
scope:
  - src/hooks/adapters/**
  - src/core/fs.ts
  - src/hooks/state.ts
exemplars:
  - {path: src/hooks/adapters/base.ts, symbol: runFromStdin}
  - {path: src/hooks/adapters/agy.ts, symbol: AgyAdapter}
  - {path: src/core/fs.ts, symbol: readTextFile}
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
- `FileSessionStore.update` throws on lock timeout so the outer `BaseHarnessAdapter.runFromStdin` catches it and fails open without performing unlocked writes.

## Reuse

Extend `BaseHarnessAdapter` in `src/hooks/adapters/base.ts` (whose `runFromStdin` enforces fail-open error handling and emits each adapter's `noop(event)` output — `AgyAdapter.noop` in `src/hooks/adapters/agy.ts`; empty string in `ClaudeAdapter.noop` in `src/hooks/adapters/claude.ts`). Use `readTextFile` in `src/core/fs.ts` for TOCTOU-safe file reads.
