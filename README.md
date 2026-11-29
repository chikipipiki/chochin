# chochin

Just-in-time, path-scoped ADR and rule briefings for coding agents (Claude Code, Antigravity `agy`, and CLI).

- **Session start:** tells the agent which repos track decisions, how to run `chochin`, and to search records before introducing new mechanisms.
- **Read briefings:** injects matching ADRs (by `scope` glob or in-code `ADR <slug>:` marker) and path-scoped rules once per agent, with repo-relative paths for direct reading.
- **Pre-edit safety net:** pauses the first edit to a file covered by an unseen ADR once, then lets the agent proceed.
- **Handover check (`Stop`):** runs `chochin lint` and optional near-change long-comment checks before an agent finishes on a dirty repo.

## Documentation

| Doc | What's inside |
|---|---|
| [docs/configuration.md](docs/configuration.md) | Getting started, `.chochin.yaml` settings reference, plugin skills (`/chochin:init`, `/chochin:maintain`), and local development commands. |
| [docs/architecture.md](docs/architecture.md) | Layered codebase mindmap, module/class inventory, inline & deferred hook sequence diagrams, session locking, and extension cookbook. |
| [docs/chochin/adr/](docs/chochin/adr/) | Chochin's own Architecture Decision Records (governed by [docs/chochin/tags.yaml](docs/chochin/tags.yaml)). |
| [plugins/chochin/](plugins/chochin/) | Single zero-install plugin package (Claude Code + Antigravity manifests, `hooks.json`, skills, and `lib/chochin.mjs`). |

## Quick Commands

```sh
# Validate ADRs in CI or locally (Node 18+)
npx chochin lint

# Development (Node 20+)
npm ci && npm run typecheck && npm test
```
