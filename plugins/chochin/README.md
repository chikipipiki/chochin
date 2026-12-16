<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/banner.jpg" alt="chochin — just-in-time briefings for your coding agents" width="100%" />
</p>

# Chochin Plugin

Just-in-time, path-scoped Architecture Decision Record (ADR) and rule briefings for **Claude Code** and **Antigravity (`agy`)**.

Instead of loading monolithic `AGENTS.md` / `CLAUDE.md` files on every turn, Chochin injects only the decisions that apply to the exact files an agent reads or edits — deterministically via lifecycle hooks, deduplicated once per agent session, with zero user `npm install`.

## What's Included

- **Lifecycle Hooks** (Claude Code & Antigravity `agy`, fail-open):
  - **Session start:** tells the agent which repos track decisions and how to search records before designing changes.
  - **Post-read briefings:** injects matching ADRs (by `scope` glob or `// ADR <slug>:` marker) and path-scoped rules once per agent per repo.
  - **Pre-edit safety net:** pauses the first edit to a file covered by an unseen ADR once, then allows subsequent edits.
  - **Handover (`Stop`):** runs `chochin lint` (and optional near-change long-comment checks) on dirty repos before the agent finishes.
- **Skills:**
  - `/chochin:init` — initialize `.chochin.yaml` and `docs/chochin/tags.yaml` in one or more git repositories and triage initial `chochin lint` findings.
  - `/chochin:maintain` — create, update, resolve, supersede, and deprecate ADRs, markers, and tag keywords.
- **Zero-install Runtime (`lib/chochin.mjs`):** single Node 18+ ESM bundle with zero external runtime dependencies.

## Quickstart

1. Install the plugin in Claude Code or Antigravity (`agy`).
2. Run `/chochin:init` (or `npx chochin init`) inside any git repository to create `.chochin.yaml` and `docs/chochin/tags.yaml`.
3. Record decisions with `/chochin:maintain` or `npx chochin new <slug>` followed by `npx chochin set <slug> --tags <tag> --scope "src/area/**"`.
4. Add `npx chochin lint` to CI to validate scopes, tags, and in-code `// ADR <slug>:` markers on every pull request.

## Requirements

- **Node.js 18+** and **git** (Linux, macOS, or Windows).
- Repositories without `.chochin.yaml` at their git root are left completely untouched.

## Links & License

- **Repository & full documentation:** https://github.com/chikipipiki/chochin
- **Configuration reference:** https://github.com/chikipipiki/chochin/blob/main/docs/configuration.md
- **CLI on npm:** `npx chochin lint` (https://www.npmjs.com/package/chochin)
- **License:** [Apache-2.0](https://github.com/chikipipiki/chochin/blob/main/LICENSE)
