---
status: superseded
date: 2026-11-29
tags: [hooks]
scope:
  - src/hooks/**
exemplars:
  - {path: src/hooks/engine.ts, symbol: HookEngine}
  - {path: src/hooks/state.ts, symbol: FileSessionStore}
  - {path: src/hooks/rules.ts, symbol: matchScopedRules}
supersedes: []
superseded-by: briefed-just-in-time-within-a-budget
---

# One compute-enqueue-flush hook core briefs agents just in time across inline and deferred harnesses

## Context

Coding agents reliably skip passive instructions to look up docs, while dumping every ADR into a monolithic `AGENTS.md` wastes context tokens. Harnesses also differ in delivery mechanics: Claude Code accepts inline `additionalContext` on `PostToolUse`, whereas Antigravity (`agy`) ignores context on `PostToolUse` and injects context on `PreInvocation`.

## Decision

One generalized hook core (`HookEngine` with pluggable `BriefingSource`s → `enqueue` → `flush`) injects path-scoped ADRs, stale markers, and two-pass deduplicated scoped rules (`.claude/rules` and `.agents/rules`) once per agent via locked atomic session state (`FileSessionStore.update`), inline on Claude Code and deferred to `PreInvocation` on `agy`, backed by a one-time `PreEdit` ADR safety net.

## Why

- Deterministic path-scoped delivery keeps context tight while ensuring every agent and spawned subagent sees applicable decisions before modifying code.
- Separating `agentKey` (`shown`, `pending`) from `sessionKey` (`roots`, `flagged`) gives parallel subagents independent briefings while letting parent `Stop` check every edited repo.
- Moving keys into `shown` only on actual delivery prevents a same-turn read-then-edit on deferred harnesses from bypassing unseen ADRs.
- Two-pass rule matching marks rules loaded natively by a harness without re-injecting them, and deduplicates mirrored rules across `.claude/rules` and `.agents/rules` by stripped-body hash and canonical realpath.
- Rejected: separate hook engines per harness — duplicates deduplication, locking, shell parsing, and rule matching.

## Consequences

- Slow FS, git, YAML, and glob work must run outside `ISessionStore.update`; the lock is held only for pure in-memory merge and atomic rename.
- Adding a new harness requires only a `BaseHarnessAdapter` subclass under `src/hooks/adapters/` registered in `src/hooks/adapters/index.ts`; adding a new briefing feature requires only a `BriefingSource` implementation.

## Reuse

Use `HookEngine` (`createDefaultHookEngine`) in `src/hooks/engine.ts`, `FileSessionStore` in `src/hooks/state.ts`, `BriefingSource`/`enqueue`/`flush` in `src/hooks/briefing.ts`, `AdrBriefingSource` in `src/hooks/sources/adr.ts`, and `matchScopedRules` in `src/hooks/rules.ts`.
