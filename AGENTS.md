# Chochin — Repository Guidelines

Chochin is an open-source, cross-harness ADR (Architecture Decision Record) context plugin. It provides deterministic, path-scoped ADR and scoped-rule injection via agent lifecycle hooks plus ADR lifecycle commands (`chochin search|new|set|resolve|supersede|deprecate|lint|init`), solving monolithic `CLAUDE.md` / `AGENTS.md` context bloat in large monorepos.

## Architecture & Targets

- **Core engine:** Shared, harness-agnostic logic for path-scoped ADR matching, one-line ADR summaries, per-agent session deduplication, scoped-rule injection, shell-change checks, and ADR lifecycle operations. How briefings are delivered (budget, queue, ordering, shell writes) is the record `briefed-in-proportion-across-harnesses`; what `Stop` checks is `checked-at-handover-only-checks-block`.
- **Harness adapters:**
  - **Claude Code:** `plugins/chochin/.claude-plugin/plugin.json` (inline hooks) + `.claude-plugin/marketplace.json`.
  - **Antigravity CLI (`agy`):** `plugins/chochin/.antigravity-plugin/plugin.json` + root `plugins/chochin/hooks.json`, registered via `.agents/plugins.json`.
  - **OpenCode:** Upcoming JS plugin adapter sharing `lib/chochin.mjs`.
- **Zero install friction:** Hook execution and core matching ship in the single committed bundle (`plugins/chochin/lib/chochin.mjs`) without requiring external package installs on the user's machine.

## Antigravity (`agy`) Integration Notes

- Workspace customizations live under `.agents/`; plugins live under `plugins/<name>/` (registered via `.agents/plugins.json`) or `.agents/plugins/<name>/`.
- Native `agy` plugins accept `.antigravity-plugin/plugin.json` (or root `plugin.json`) and require `hooks.json` directly at the plugin root (not nested under `hooks/hooks.json`).
- `hooks.json` handlers receive camelCase JSON on stdin (`conversationId`, `workspacePaths`, `cwd`, `toolCall`, `hookEventName`, etc.) and write JSON to stdout.
- Supported `agy` hook events: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`.
  - Context injection uses `injectSteps` (`{"systemMessage": {"systemMessage": "..."}}`) in `SessionStart`, `PreInvocation`, or `PostInvocation`.
  - `PreToolUse` supports `decision` (`allow` | `deny` | `ask` | `force_ask`), `reason`, and `overwrite`.

## Active Workstreams

1. **v1.0.0 release & distribution:** Claude Code marketplace, Antigravity (`agy`) plugin distribution, npm CLI (`chochin`), and Apache-2.0 open-source release.
2. **Next harness adapter:** OpenCode JS plugin adapter sharing the core engine and `plugins/chochin/lib/chochin.mjs`.
3. **Benchmarks:** Standalone benchmark suite evaluating Chochin against baseline and hierarchical docs trees on real merged PRs (maintained separately in `chikipipiki/chochin-benches`).

## Working Conventions

- **Commands:** `npm ci`, `npm test` (vitest; Node 20+), `npm run build` (writes `plugins/chochin/lib/chochin.mjs`, must be committed with source changes), `node plugins/chochin/lib/chochin.mjs lint`.
- **Runtime constraints:**
  - **Node 18+, zero user install:** Everything ships inside the single esbuild bundle; only add dependencies that bundle cleanly.
  - **Hooks fail open:** Hook errors and repos without `.chochin.yaml` at their git root let tool calls proceed (empty stdout on Claude Code; valid no-op JSON on `agy`, e.g. `{"decision":"allow"}` / `{}`).
  - **Multi-repo sessions:** Resolve each path's repo via `locate` (never session `cwd`), and key per-agent state by repo.
  - **Cross-platform (Linux/macOS/Windows):** Compare paths with `path.relative`, resolve real paths with `realpathSync.native`, normalize repo-relative paths to `/`.
- **Known limits:** Intentional trade-offs and harness constraints are documented in `docs/known-limits.md` — check there before treating them as bugs.
- Keep this file concise; avoid monolithic rule bloat.
