# Chochin — Repository Guidelines

Chochin is an open-source, cross-harness ADR (Architecture Decision Record) context plugin. It provides deterministic, path-scoped ADR and scoped-rule injection via agent lifecycle hooks plus ADR lifecycle commands (`chochin search|new|set|resolve|supersede|deprecate|lint|init`), solving monolithic `CLAUDE.md` / `AGENTS.md` context bloat in large monorepos.

## Architecture & Targets

- **Core engine:** Shared, harness-agnostic logic for path-scoped ADR matching, one-line ADR summaries, per-agent session deduplication, scoped-rule injection, and ADR lifecycle operations.
- **Harness adapters:**
  - **Claude Code:** `plugins/chochin/.claude-plugin/plugin.json` (inline hooks) + `.claude-plugin/marketplace.json`.
  - **Antigravity CLI (`agy`):** `plugins/chochin/.antigravity-plugin/plugin.json` + root `plugins/chochin/hooks.json`, registered via `.agents/plugins.json`.
  - **OpenCode (Slice 1B):** Separate JS plugin adapter (planned after Slice 1A).
- **Zero install friction:** Hook execution and core matching ship in the single committed bundle (`plugins/chochin/lib/chochin.mjs`) without requiring external package installs on the user's machine.

## Antigravity (`agy`) Integration Notes

- Workspace customizations live under `.agents/`; plugins live under `plugins/<name>/` (registered via `.agents/plugins.json`) or `.agents/plugins/<name>/`.
- Native `agy` plugins accept `.antigravity-plugin/plugin.json` (or root `plugin.json`) and require `hooks.json` directly at the plugin root (not nested under `hooks/hooks.json`).
- `hooks.json` handlers receive camelCase JSON on stdin (`conversationId`, `workspacePaths`, `cwd`, `toolCall`, `hookEventName`, etc.) and write JSON to stdout.
- Supported `agy` hook events: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`.
  - Context injection uses `injectSteps` (`{"systemMessage": {"systemMessage": "..."}}`) in `SessionStart`, `PreInvocation`, or `PostInvocation`.
  - `PreToolUse` supports `decision` (`allow` | `deny` | `ask` | `force_ask`), `reason`, and `overwrite`.

## Active Workstreams

1. **Cross-harness generalization:** Shared ADR matching/deduplication core for Claude Code and Antigravity CLI (`agy`) in Slice 1A; OpenCode JS plugin and Codex in Slice 1B.
2. **Reproducible monorepo benchmark (`/benchmarks`):**
   - Mine ~25–30 realistic path-scoped ADRs from a pinned MIT/Apache 2.0 monorepo commit.
   - Evaluate 8–10 multi-domain tasks across three setups: (A) No ADRs, (B) Monolithic `AGENTS.md`, (C) Chochin path-scoped injection.
   - Grade deterministically via `git diff` assertions (compliance %, average context tokens, turn count).
3. **Launch assets:** `README.md` with benchmark results, terminal demo GIF, and lightweight landing page (Firebase Hosting / Cloud Run).

## Working Conventions

- **Commands:** `npm ci`, `npm test` (vitest; Node 20+), `npm run build` (writes `plugins/chochin/lib/chochin.mjs`, must be committed with source changes), `node plugins/chochin/lib/chochin.mjs lint`.
- **Runtime constraints:**
  - **Node 18+, zero user install:** Everything ships inside the single esbuild bundle; only add dependencies that bundle cleanly.
  - **Hooks fail open:** Hook errors and repos without `.chochin.yaml` at their git root let tool calls proceed (empty stdout on Claude Code; valid no-op JSON on `agy`, e.g. `{"decision":"allow"}` / `{}`).
  - **Multi-repo sessions:** Resolve each path's repo via `locate` (never session `cwd`), and key per-agent state by repo.
  - **Cross-platform (Linux/macOS/Windows):** Compare paths with `path.relative`, resolve real paths with `realpathSync.native`, normalize repo-relative paths to `/`.
- Keep this file concise; avoid monolithic rule bloat.
- Local scratch plans live in `plans/` (gitignored — do not commit).
