# Chochin — Repository Guidelines

Chochin is an open-source, cross-harness ADR (Architecture Decision Record) context plugin. It provides deterministic, path-scoped ADR injection via agent lifecycle hooks plus ADR lifecycle tools (`/init`, `/adr search`, `write`, `superseded`), solving monolithic `CLAUDE.md` / `AGENTS.md` context bloat in large monorepos.

## Architecture & Targets

- **Core engine:** Shared, harness-agnostic logic for path-scoped ADR matching, compressed rule extraction, session-level deduplication, and ADR lifecycle operations.
- **Harness adapters:**
  - **Claude Code:** `.claude-plugin/` manifest + lifecycle hooks.
  - **Antigravity CLI (`agy`) / OpenCode:** `.agents/` plugin/customization layout + lifecycle hooks.
- **Zero install friction:** Hook execution and core matching must run without requiring external package installs or heavy build steps on the user's machine.

## Antigravity (`agy`) Integration Notes

- Workspace customizations live under `.agents/` (e.g., `.agents/plugins/<name>/`).
- Native `agy` plugins require `plugin.json` and `hooks.json` directly at the plugin root (not nested under `hooks/hooks.json`).
- `hooks.json` handlers receive camelCase JSON on stdin (`conversationId`, `workspacePaths`, `cwd`, `toolCall`, `hookEventName`, etc.) and write JSON to stdout.
- Supported `agy` hook events: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`.
  - Context injection uses `injectSteps` (`{"systemMessage": {"systemMessage": "..."}}`) in `SessionStart`, `PreInvocation`, or `PostInvocation`.
  - `PreToolUse` supports `decision` (`allow` | `deny` | `ask` | `force_ask`), `reason`, and `overwrite`.

## Active Workstreams

1. **Cross-harness generalization:** Extract and wire shared ADR matching/deduplication logic for Claude Code and Antigravity CLI (`agy`) / OpenCode.
2. **Reproducible monorepo benchmark (`/benchmarks`):**
   - Mine ~25–30 realistic path-scoped ADRs from a pinned MIT/Apache 2.0 monorepo commit.
   - Evaluate 8–10 multi-domain tasks across three setups: (A) No ADRs, (B) Monolithic `AGENTS.md`, (C) Chochin path-scoped injection.
   - Grade deterministically via `git diff` assertions (compliance %, average context tokens, turn count).
3. **Launch assets:** `README.md` with benchmark results, terminal demo GIF, and lightweight landing page (Firebase Hosting / Cloud Run).

## Working Conventions

- **Commands:** `npm ci`, `npm test` (vitest; Node 20+), `npm run build` (writes `plugin/lib/chochin.mjs`, must be committed with source changes), `node plugin/lib/chochin.mjs lint`.
- **Runtime constraints:**
  - **Node 18+, zero user install:** Everything ships inside the single esbuild bundle; only add dependencies that bundle cleanly.
  - **Hooks fail open:** Hook errors print nothing and let tool calls proceed; repos without `.chochin.yaml` at their git root get no output.
  - **Multi-repo sessions:** Resolve each path's repo via `locate` (never session `cwd`), and key per-agent state by repo.
  - **Cross-platform (Linux/macOS/Windows):** Compare paths with `path.relative`, resolve real paths with `realpathSync.native`, normalize repo-relative paths to `/`.
- Keep this file concise; avoid monolithic rule bloat.
- Local scratch plans live in `plans/` (gitignored — do not commit).
