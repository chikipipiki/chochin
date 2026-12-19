<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/banner.jpg" alt="chochin — just-in-time briefings for your coding agents" width="100%" />
</p>

# Chochin Plugin

Just-in-time, path-scoped Architecture Decision Record (ADR) and rule briefings for **Claude Code** and **Antigravity (`agy`)**.

Instead of loading monolithic `AGENTS.md` / `CLAUDE.md` files on every turn, Chochin injects only the decisions that apply to the exact files an agent reads or edits — deterministically via lifecycle hooks, deduplicated once per agent session, with zero user `npm install`.

## What's Included

- **Lifecycle Hooks** (Claude Code & Antigravity `agy`, fail-open):
  - **Session start:** tells the agent (and, on Claude Code, each subagent it spawns) which repos track decisions and how to search records before designing changes; on `agy` and on Windows it names `chochin` as `node "<bundle>"`, since an `agy` plugin can't add a command to `PATH` and on Windows Claude Code gets no `chochin` shell function.
  - **Post-read briefings:** injects matching ADRs (by `scope` glob or `// ADR <slug>:` marker) and path-scoped rules once per agent per repo, for files read directly, by a shell command that shows content (`cat src/*.ts`, `sed -n`, `git diff -- <file>`, …; not test runners, linters or scripts), or by a content-mode Grep; a rule found by a shell read or Grep is told once as its path and title, and a file read directly later still gets its full text once. Shell arguments are expanded as the shell would (`**/` spans folders only on Claude Code under zsh; an unmatched glob such as `app/[id]/page.tsx` is taken as written); variables, command substitution and aliases are not, and the edit pause catches what parsing misses. A search (`grep`, `rg`, `git grep`) over several files, a folder or nothing named, and a bare `git diff`, count by the files their output names (Claude Code's Bash stdout; `agy`'s `run_command` `result`), so `grep -n x src/**/*.ts` briefs only the files it printed lines from and a search that printed nothing or failed briefs nothing; PowerShell (Windows) takes no files from output and doesn't expand wildcards (`Get-Content src/*.ts` briefs nothing). A record file counts as read only when shown whole (a direct read, `cat`, or `chochin show`, also as `node "<bundle>" show` in PowerShell) by a call that succeeded, not by a search hit, `head` or a failed `show`. The guidance after the records ("Follow the accepted records…") comes once per agent, and once per output.
  - **Rule folders:** `.claude/rules` (`paths:`, a YAML list or a comma-separated string; `*.md` matches at any depth, `/*.md` only at the root) and `.agents/rules` (`trigger: glob`, `globs:`). For a repo used with more than one harness, put rules in `.agents/rules`: Claude Code doesn't read `.agents/` ([docs](https://code.claude.com/docs/en/memory): "Not read: … anything under a `.agents/` directory"), so chochin tells those rules there; `.claude/rules` reach `agy` only through chochin.
  - **Pre-edit safety net:** pauses the first edit to a file covered by an unseen ADR once, then allows subsequent edits; the first write to a file adds a one-line reminder naming the records in force, each record once per agent.
  - **Size limit:** briefings and pauses stay under one budget per hook output; what doesn't fit waits for the next hook and is marked told only once shown.
  - **Shell writes:** files a shell command (Bash, or PowerShell on Windows) changed get the same check as an edit, after the command; a background command (run in the background, or moved there by Claude Code past its timeout) is checked at the first `Stop` after it ends, and a command cut off before its post hook (cancelled) at the agent's next `Stop`.
  - **Handover (`Stop`):** checks the shell commands no post hook checked (background ones that ended, cancelled ones), then runs `chochin lint` (and optional near-change long-comment checks on the session's own files) on dirty repos before the agent finishes.
- **Skills** (on `agy` without the prefix: `/init`, `/maintain`):
  - `/chochin:init` — initialize `.chochin.yaml` and `docs/chochin/tags.yaml` in one or more git repositories and triage initial `chochin lint` findings.
  - `/chochin:maintain` — create, update, resolve, supersede, and deprecate ADRs, markers, and tag keywords.
- **Zero-install Runtime (`lib/chochin.mjs`):** single Node 18+ ESM bundle with zero external runtime dependencies.

## Quickstart

1. Install the plugin in Claude Code or Antigravity (`agy`).
2. Run `/chochin:init` (or `npx chochin init`) inside any git repository to create `.chochin.yaml` and `docs/chochin/tags.yaml`.
3. Record decisions with `/chochin:maintain`, or by hand: add a tag first (`npx chochin tags add auth --covers "Sign-in, sessions and tokens" --keywords login,session`), then `npx chochin new <slug>` followed by `npx chochin set <slug> --tags auth --scope "src/auth/**"`.
4. Add `npx chochin lint --base origin/<base branch>` to CI to validate scopes, tags, and in-code `// ADR <slug>:` markers on every pull request, and flag deleted or renamed slugs (GitHub Actions: `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`, checkout with `fetch-depth: 0`).

## Requirements

- **Node.js 18+** and **git** (Linux, macOS, or Windows).
- Repositories without `.chochin.yaml` at their git root are left completely untouched.

## Links & License

- **Repository & full documentation:** https://github.com/chikipipiki/chochin
- **Configuration reference:** https://github.com/chikipipiki/chochin/blob/main/docs/configuration.md
- **CLI on npm:** `npx chochin lint` (https://www.npmjs.com/package/chochin)
- **License:** [Apache-2.0](https://github.com/chikipipiki/chochin/blob/main/LICENSE)
