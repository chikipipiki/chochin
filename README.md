<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/banner.jpg" alt="chochin — just-in-time briefings for your coding agents" width="100%" />
</p>

<p align="center">
  <strong>Just-in-time, path-scoped ADR and rule briefings for your coding agent of choice.</strong><br />
  Deterministic lifecycle hooks for Claude Code, Antigravity (<code>agy</code>), and standalone CLI / CI — zero runtime dependencies.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/chochin"><img src="https://img.shields.io/npm/v/chochin.svg" alt="npm version" /></a>
  <a href="https://github.com/chikipipiki/chochin/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg" alt="Node >= 18" />
  <a href="https://github.com/chikipipiki/chochin/actions/workflows/ci.yml"><img src="https://github.com/chikipipiki/chochin/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

---

## Why Chochin?

Most real repos end up with a `README`, `AGENTS.md` / `CLAUDE.md`, `.agents/rules`, and a `docs/` tree all pointing at each other. Over time two things break down: **nothing ensures an agent actually reads the right doc before editing a file**, and **docs quietly go stale** as paths move and decisions change without anything catching it.

**Chochin** keeps architectural decisions as small, structured Markdown records (`docs/chochin/adr/<slug>.md`) with path globs (`scope`) and optional in-code pointers (`// ADR <slug>: why`). Agent lifecycle hooks inject **only the decisions that apply to the files being read, edited, or changed by a shell command** (deduplicated once per session, specific records first, each hook output kept under Claude Code's context cap), pause blind edits to covered files once, and lint scopes, tags, and code markers on handover and in CI so records don't rot.

## How It Works

| Lifecycle Hook | What Chochin Does |
|---|---|
| **`SessionStart`** (and Claude Code's `SubagentStart`) | Tells the agent, and each subagent it spawns, which repos in the workspace track decisions, how to invoke `chochin` (on `agy` and on Windows, as `node "<bundle>"`: an `agy` plugin can't add a command to `PATH`, and on Windows Claude Code gets no `chochin` shell function), and to search records before introducing new mechanisms. |
| **Post-read (`PostToolUse` / `PreInvocation`)** | Matches ADRs by `scope` glob or `// ADR <slug>:` code marker (plus path-scoped rules) for files the agent reads (shell commands, PowerShell included, and Claude Code's Grep count only when they show content: `cat src/*.ts`, `sed -n`, `git diff -- <file>`, not test runners, linters or scripts; a search over several files, a folder or nothing named, such as `grep -n x src/*.ts`, `grep -r`, `rg` or `git grep`, and a bare `git diff`, count by the files their output names (Claude Code's Bash stdout, or a failed call's error output; `agy`'s `run_command` result), so a search briefs only the files it printed lines from and one that printed nothing, or only shell errors such as zsh's `no matches found`, briefs nothing; PowerShell takes no files from output and doesn't expand wildcards, so there such searches and `Get-Content src/*.ts` brief nothing), injecting concise one-line summaries with repo-relative paths once per agent per repo (on Claude Code, a record only a search's lines drew is named without its summary). Files git ignores (build output, `node_modules`) brief nothing. A rule found by a shell read or Grep is told once as its path and title (except a one-file `cat`, `head` or `sed -n` line range with no pipe or output redirect on Claude Code, which loads `.claude/rules` for it itself); a file read directly later still gets its full text once. Shell arguments are expanded as the shell would (`**/` spans folders only on Claude Code when the hook's `SHELL` is zsh; a glob that matches nothing is taken as written, so `cat app/[id]/page.tsx` counts); variables, command substitution and aliases are not, and the edit pause catches what parsing misses. A briefing too long for one hook output waits for the next. A record file counts as read only when shown whole (a direct read, `cat`, or `chochin show`, also as `node "<bundle>" show`, the form the agent runs in PowerShell) by a call that succeeded; a search hit, `head` of one, or a `show` that failed leaves the first edit under it paused. |
| **Pre-edit (`PreToolUse`)** | Safety net: pauses the first edit to a file covered by an unseen ADR once so the agent reads it first; the first write to a file adds a one-line reminder naming the records in force, each record once per agent (later reminders count the ones named earlier). |
| **Shell writes (`PreToolUse` / `PostToolUse` / `PostToolUseFailure` / `PermissionDenied` on Bash and PowerShell)** | Notes when each shell command starts; afterwards, the files git lists (tracked or untracked, not ignored) that changed since then get the same check as an edit, after the fact (deleted files are not detected). More changed files than `briefing.mass-change` (default 30) get one line instead of their records. A command running in the background (asked for, or moved there by Claude Code past its timeout) is compared at the first `Stop` after it ends (Claude Code), and a command cut off before its post hook (cancelled) at the agent's next `Stop`; what they changed is told at the next tool call (on `agy`, its next `PreInvocation`), or in the `Stop` block when the handover checks block anyway. A command Claude Code's auto mode denies never ran, and is dropped. |
| **Handover (`Stop`)** | Compares the shell commands no post hook checked (background ones that ended, cancelled ones), then runs `chochin lint` (and optional near-change long-comment checks on the files this session wrote) before an agent finishes on a dirty repository. |

Path-scoped rules come from two folders at the repo root: `.claude/rules` (`paths:` frontmatter, a YAML list or a comma-separated string, read as Claude Code reads it: `*.md` matches at any depth, `/*.md` only at the root) and `.agents/rules` (`trigger: glob` with `globs:`). For a repo used with more than one harness, put rules in `.agents/rules`: Claude Code doesn't read `.agents/` itself ([its docs](https://code.claude.com/docs/en/memory): "Not read: … anything under a `.agents/` directory"), so chochin tells those rules there, while `.claude/rules` reach `agy` only through chochin.

All hooks **fail open**: repositories without `.chochin.yaml` at their git root are untouched, and unexpected hook errors never block tool calls.

## What It Looks Like

When an agent opens a file covered by an ADR (via `scope` glob or `// ADR <slug>:` marker), Chochin injects a single-line briefing once per session:

```text
# Agent reads src/auth/session.ts → post-read hook injects:
Records that apply to what you just read (each is told once; full record: read the file path shown or run `chochin show <slug>`; `chochin for <path>` lists them again):
  stateless-jwt-sessions  [accepted]  Auth uses stateless signed JWTs — Do not add server-side session storage or cross-middleware state imports.  (docs/chochin/adr/stateless-jwt-sessions.md; scope src/auth/** matches src/auth/session.ts)
Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (maintain skill).
```

If an agent tries to edit a covered file cold without having seen the ADR yet, `PreToolUse` pauses the first edit once so it reads the constraint before writing:

```text
# Agent edits src/payments/webhook.ts cold → PreToolUse pauses once:
Edit paused once: read the records that apply to src/payments/webhook.ts (...), then send the edit again, changed if it needs to be. These won't pause an edit again this session.
  idempotent-webhook-handlers  [accepted]  Stripe webhooks must be idempotent — Key deduplication on event.id inside a DB transaction before mutating state.  (docs/chochin/adr/idempotent-webhook-handlers.md; scope src/payments/**)
```

A file changed by a shell command (`sed -i`, a heredoc, a script) gets the same check once the command has run:

```text
# Agent runs `sed -i 's/retry/backoff/' src/payments/webhook.ts` cold → PostToolUse reports once:
Records you haven't seen yet apply to src/payments/webhook.ts, which changed while your shell command ran (full record: read the file path shown or run `chochin show <slug>`):
  idempotent-webhook-handlers  [accepted]  Stripe webhooks must be idempotent — Key deduplication on event.id inside a DB transaction before mutating state.  (docs/chochin/adr/idempotent-webhook-handlers.md; scope src/payments/**)
Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (maintain skill).
If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.
```

The guidance after the records ("Follow the accepted records…", or for an undecided record "An undecided record is an open question…") comes once per agent, with the first briefing that needs it, as in the first and last examples, and once in an output that carries several briefings; later briefings, pauses and shell-change messages name each record's status in its line.

## Installation

### Claude Code

```sh
claude plugin marketplace add chikipipiki/chochin
claude plugin install chochin@chochin
```

### Antigravity (`agy`)

Install the native plugin package directly from GitHub, or from a local clone's plugin folder:

```sh
agy plugin install https://github.com/chikipipiki/chochin
# or (explicit plugin subfolder)
agy plugin install https://github.com/chikipipiki/chochin/tree/main/plugins/chochin
# or (local clone)
git clone https://github.com/chikipipiki/chochin && agy plugin install ./chochin/plugins/chochin
```

Or register `plugins/chochin` per workspace via `.agents/plugins.json`, as this repository does. On `agy`, both `/chochin:init` / `/chochin:maintain` and `/init` / `/maintain` invoke the plugin skills.

### CLI & CI (Node 18+)

Zero runtime dependencies — everything ships in a single ESM bundle:

```sh
# Initialize .chochin.yaml and docs/chochin/tags.yaml in a git repo
npx chochin init

# Validate all ADRs, markers, scopes, and tags in CI on every pull request
# (--base also flags deleted or renamed slugs and changed Decisions since the base branch)
npx chochin lint --base origin/<base branch>
```

In GitHub Actions, check out with history so the merge base exists (on a push, `base_ref` is empty and the default
branch stands in):

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
- run: npx chochin lint --base origin/${{ github.base_ref || github.event.repository.default_branch }}
```

## Quickstart

1. **Initialize your repo:** run `/chochin:init` (`/init` on `agy`; via the installed plugin skill) or `npx chochin init`.
2. **Record a decision:**
   ```sh
   npx chochin tags add auth --covers "Sign-in, sessions and tokens" --keywords login,session
   npx chochin new my-decision-slug
   npx chochin set my-decision-slug --tags auth --scope "src/auth/**"
   ```
3. **Search & inspect:**
   ```sh
   npx chochin search "auth session"
   npx chochin for src/auth/session.ts
   npx chochin show my-decision-slug
   ```
4. **Maintain lifecycle:** `new`, `set`, `resolve`, `supersede`, `deprecate`, and `lint` — or let the `/chochin:maintain` plugin skill (`/maintain` on `agy`) guide updates automatically.

Run `npx chochin help` for the complete command reference.

> **Starting from zero ADRs?** You don't need a backlog of docs upfront. Start by turning 2–3 recurring architectural constraints (from PR reviews or scattered `docs/` pointers) into scoped ADRs, and grow or supersede them incrementally with `/chochin:maintain` as code changes.

## Harness Support

| Harness | Status | Packaging |
|---|---|---|
| **Claude Code** | Supported | `plugins/chochin/.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` |
| **Antigravity (`agy`)** | Supported | `plugins/chochin/.antigravity-plugin/plugin.json` + root `plugins/chochin/hooks.json` |
| **CLI / CI** | Supported | `npx chochin <command>` (Node 18+, Linux / macOS / Windows) |
| **OpenCode** | Planned | Upcoming JS plugin adapter sharing `lib/chochin.mjs` |

## Documentation

| Doc | What's inside |
|---|---|
| [docs/configuration.md](https://github.com/chikipipiki/chochin/blob/main/docs/configuration.md) | `.chochin.yaml` settings reference, plugin skills (`/chochin:init`, `/chochin:maintain`), and local development commands. |
| [docs/architecture.md](https://github.com/chikipipiki/chochin/blob/main/docs/architecture.md) | Layered codebase map, module inventory, inline & deferred hook flows, session locking, and extension cookbook. |
| [docs/known-limits.md](https://github.com/chikipipiki/chochin/blob/main/docs/known-limits.md) | Intentional trade-offs, briefing budget sizing (`9,000` chars vs harness caps), and Claude Code / Antigravity limits. |
| [docs/chochin/adr/](https://github.com/chikipipiki/chochin/tree/main/docs/chochin/adr) | Chochin's own Architecture Decision Records (governed by [docs/chochin/tags.yaml](https://github.com/chikipipiki/chochin/blob/main/docs/chochin/tags.yaml)). |
| [plugins/chochin/](https://github.com/chikipipiki/chochin/tree/main/plugins/chochin) | Single zero-install plugin package (Claude Code + Antigravity manifests, `hooks.json`, skills, and `lib/chochin.mjs`). |

## Development

Requires **Node 20+** for development tests (the shipped bundle targets **Node 18+**):

```sh
npm ci
npm run typecheck
npm test
node plugins/chochin/lib/chochin.mjs lint
```

## License

Licensed under the [Apache License, Version 2.0](https://github.com/chikipipiki/chochin/blob/main/LICENSE).
