---
status: accepted
date: 2026-11-29
tags: [hooks]
scope:
  - src/hooks/**
exemplars:
  - {path: src/hooks/briefing.mjs, symbol: computeBriefingItems}
  - {path: src/hooks/state.mjs, symbol: withSession}
  - {path: src/hooks/rules.mjs, symbol: matchScopedRules}
supersedes: []
superseded-by: null
---

# One compute-enqueue-flush hook core briefs agents just in time across inline and deferred harnesses

## Context

Coding agents reliably skip passive instructions to look up docs, while dumping every ADR into a monolithic `AGENTS.md` wastes context tokens. Harnesses also differ in delivery mechanics: Claude Code accepts inline `additionalContext` on `PostToolUse`, whereas Antigravity (`agy`) ignores context on `PostToolUse` and injects context on `PreInvocation`.

## Decision

One generalized hook core (`computeBriefingItems` → `enqueue` → `flush`) injects path-scoped ADRs, stale markers, and two-pass deduplicated scoped rules (`.claude/rules` and `.agents/rules`) once per agent via locked atomic session state (`withSession`), inline on Claude Code and deferred to `PreInvocation` on `agy`, backed by a one-time `PreEdit` ADR safety net.

## Why

- Deterministic path-scoped delivery keeps context tight while ensuring every agent and spawned subagent sees applicable decisions before modifying code.
- Separating `agentKey` (`shown`, `pending`) from `sessionKey` (`roots`, `flagged`) gives parallel subagents independent briefings while letting parent `Stop` check every edited repo.
- Moving keys into `shown` only on actual delivery prevents a same-turn read-then-edit on deferred harnesses from bypassing unseen ADRs.
- Two-pass rule matching marks rules loaded natively by a harness without re-injecting them, and deduplicates mirrored rules across `.claude/rules` and `.agents/rules` by stripped-body hash and canonical realpath.
- Rejected: separate hook engines per harness — duplicates deduplication, locking, shell parsing, and rule matching.

## Consequences

- Slow FS, git, YAML, and glob work must run outside `withSession`; the lock is held only for pure in-memory merge and atomic rename.
- Adding a new harness requires only a thin stdin/stdout adapter under `src/hooks/adapters/`.

## Reuse

Use `onSessionStart`, `onPostRead`, `onPreEdit`, `onPreInvocation`, and `onStop` in `src/hooks/lifecycle.mjs`, `withSession` in `src/hooks/state.mjs`, `computeBriefingItems`/`enqueue`/`flush` in `src/hooks/briefing.mjs`, and `matchScopedRules` in `src/hooks/rules.mjs`.
