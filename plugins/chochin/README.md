<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/banner.jpg" alt="chochin — just-in-time briefings for your coding agents" width="100%" />
</p>

# Chochin Plugin

Just-in-time, path-scoped Architecture Decision Record (ADR) and rule briefings for **Claude Code** and **Antigravity (`agy`)**.

Instead of loading monolithic `AGENTS.md` / `CLAUDE.md` files on every turn, Chochin injects only the decisions that apply to the exact files an agent reads or edits — deterministically via lifecycle hooks, deduplicated once per agent session, with zero user `npm install`.

## What's Included

- **Lifecycle Hooks** (Claude Code & Antigravity `agy`, fail-open):
  - **Session start:** Orients the agent (and spawned subagents) on opted-in repos, how to invoke `chochin`, and to search records before introducing new mechanisms.
  - **Post-read briefings:** Injects matching ADRs (by `scope` glob or `// ADR <slug>:` marker) and path-scoped rules once per agent per repo across direct reads, Grep, and content-showing shell commands (`cat`, `sed -n`, `git diff`, `grep`/`rg`). Search-only hits name matching records without summaries, gitignored files are skipped, and oversized outputs wait in the session queue under a 9,000-char per-hook budget.
  - **Cross-harness path-scoped rules:** Reads `.claude/rules` (`paths:`) and `.agents/rules` (`trigger: glob` with `globs:`). For multi-harness repos, keep shared rules in `.agents/rules` so both Claude Code (via Chochin) and Antigravity receive them.
  - **Pre-edit safety net:** Pauses the first blind edit to a file covered by an unseen ADR once so the agent reads the constraint first, and adds a one-line reminder on first write naming the records in force.
  - **Shell writes:** Snapshots timestamps before Bash or PowerShell commands and checks modified git-listed files afterward (collapsing bulk edits above `briefing.mass-change` into one line; background and cancelled commands are checked on the next `Stop`).
  - **Handover (`Stop`):** Compares pending background/cancelled shell commands, then runs `chochin lint` (and optional near-change long-comment checks on the session's own files) on dirty repos before finishing.
- **Skills** *(both `/chochin:init` / `/chochin:maintain` and `/init` / `/maintain` work on `agy`)*:
  - `/chochin:init` — initialize `.chochin.yaml` and `docs/chochin/tags.yaml` in one or more git repositories and triage initial `chochin lint` findings.
  - `/chochin:maintain` — create, update, resolve, supersede, and deprecate ADRs, markers, tag keywords, and flagged comments.
- **Zero-install Runtime (`lib/chochin.mjs`):** Single Node 18+ ESM bundle with zero external runtime dependencies.

## Quickstart

1. Install the plugin:
   - **Claude Code:** `claude plugin marketplace add chikipipiki/chochin && claude plugin install chochin@chochin`
   - **Antigravity (`agy`):** `agy plugin install https://github.com/chikipipiki/chochin`
2. Run `/chochin:init` (or `npx chochin init`) inside a git repository to create `.chochin.yaml` and `docs/chochin/tags.yaml`.
3. Record decisions with `/chochin:maintain`, or via CLI: `npx chochin tags add auth --covers "Sign-in and sessions" --keywords login,session`, then `npx chochin new <slug>` and `npx chochin set <slug> --tags auth --scope "src/auth/**"`.
4. Add `npx chochin lint --base origin/<base branch>` to CI to validate scopes, tags, and in-code `// ADR <slug>:` markers on every pull request (in GitHub Actions, checkout with `fetch-depth: 0` and pass `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`).

## Requirements

- **Node.js 18+** and **git** (Linux, macOS, or Windows).
- Repositories without `.chochin.yaml` at their git root are left completely untouched.

## Links & License

- **Repository & full documentation:** https://github.com/chikipipiki/chochin
- **Configuration reference:** https://github.com/chikipipiki/chochin/blob/main/docs/configuration.md
- **Hook messages reference:** https://github.com/chikipipiki/chochin/blob/main/docs/hook-messages.md
- **Known limits & trade-offs:** https://github.com/chikipipiki/chochin/blob/main/docs/known-limits.md
- **Benchmarks & results:** https://github.com/chikipipiki/chochin-benches/blob/main/RESULTS.md
- **CLI on npm:** `npx chochin lint` (https://www.npmjs.com/package/chochin)
- **License:** [Apache-2.0](https://github.com/chikipipiki/chochin/blob/main/LICENSE)
