---
status: accepted
date: 2026-11-29
tags: [distribution]
scope:
  - scripts/build.ts
  - src/core/runtime.ts
  - plugins/chochin/.antigravity-plugin/**
  - plugins/chochin/.claude-plugin/**
  - plugins/chochin/hooks.json
  - package.json
exemplars:
  - {path: scripts/build.ts}
  - {path: src/core/runtime.ts, symbol: bundlePath}
supersedes: []
superseded-by: null
---

# One committed bundle serves all coding harnesses with zero user install

## Context

Chochin runs on every agent lifecycle hook across Claude Code, Antigravity (`agy`), and plain terminals/CI. Requiring users to run `npm install` or maintain separate per-repo vendored copies creates version drift and install friction across operating systems.

## Decision

Chochin ships one committed Node 18+ ESM bundle (`plugins/chochin/lib/chochin.mjs`) alongside shared skills and thin provider manifests (`plugins/chochin/.claude-plugin/plugin.json`, `plugins/chochin/.antigravity-plugin/plugin.json`, and root `plugins/chochin/hooks.json`), with no per-repo vendored CLI copy or shell launcher wrapper.

## Why

- One build artifact keeps hook logic, CLI commands, and version numbers identical across harnesses (`scripts/build.ts` checks version parity across `package.json` and both plugin manifests).
- Invoking `node` directly from provider manifests works identically on Linux, macOS, and Windows without POSIX-only shell scripts.
- Briefings include each record's repo-relative path so agents under strict sandboxes can read full ADRs directly via file-read tools, while CI and terminals run `npx chochin lint`.
- Rejected: vendoring `tools/chochin.mjs` into every target repo — forces upgrade churn and pollutes target repositories.
- Rejected: separate build bundles per harness — duplicates ~400 KB of identical core logic and risks drift.

## Consequences

- Every change under `src/` requires running `npm run build` and committing `plugins/chochin/lib/chochin.mjs` (checked in CI).
- Dependencies added to `package.json` must bundle cleanly into a single ESM file targeting Node 18+.

## Reuse

Build the bundle with `scripts/build.ts` (`tsx scripts/build.ts`, entrypoint `src/cli/index.ts`) and resolve its runtime path with `bundlePath()` in `src/core/runtime.ts`. Do not add per-harness build outputs or POSIX wrapper scripts.
