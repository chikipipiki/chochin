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

**Chochin** keeps architectural decisions as small, structured Markdown records (`docs/chochin/adr/<slug>.md`) with path globs (`scope`) and optional in-code pointers (`// ADR <slug>: why`). Agent lifecycle hooks inject **only the decisions that apply to the files being read, edited, or changed by a shell command** — deduplicated once per agent session, prioritized by specificity, and budgeted per hook output — pause blind edits once, and lint scopes, tags, and code markers on handover and in CI so records don't rot.

<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/chochin-hook.gif" alt="Chochin just-in-time ADR hook briefing in action" width="100%" />
</p>

> **Everybody needs benchmarks — [here are ours](https://github.com/chikipipiki/chochin-benches/blob/main/RESULTS.md).**
> Reproducible evaluations on unseen real pull requests comparing `baseline`, a hierarchical `docs-tree`, and `chochin` — with held-out upstream tests, automated ADR checks, cache-agnostic prompt-token accounting, and anonymized blind code reviews ([`chikipipiki/chochin-benches`](https://github.com/chikipipiki/chochin-benches)).

## How It Works

| Lifecycle Hook | What Chochin Does |
|---|---|
| **`SessionStart`** *(+ Claude Code `SubagentStart`)* | Orients the agent (and each spawned subagent) on which workspace repos track decisions, how to invoke `chochin`, and to search existing records before introducing new mechanisms. |
| **Post-read** *(`PostToolUse` / `PreInvocation`)* | Matches ADRs (by `scope` glob or `// ADR <slug>:` marker) and path-scoped rules when the agent reads files directly, via Grep, or through content-showing shell commands (`cat`, `sed -n`, `git diff`, `grep`/`rg`). Injects each record's decision once per agent per repo (search-only hits name matching records without summaries; overflow waits in the session queue). |
| **Pre-edit** *(`PreToolUse`)* | Deterministic safety net: pauses the first blind edit to a file covered by an unseen ADR once so the agent reads the record before writing, and adds a one-line reminder on the first write naming the records in force. |
| **Shell writes** *(`PreToolUse` / `PostToolUse` / `Stop`)* | Snapshots timestamps before Bash or PowerShell commands and checks any modified git-listed files afterward (collapsing mass changes above `briefing.mass-change` into one line). Background and cancelled commands are compared on the next `Stop`. |
| **Handover** *(`Stop`)* | Compares any pending background or cancelled shell commands, then runs `chochin lint` (plus optional near-change long-comment checks on files this session wrote) before an agent finishes on a dirty repo. |

- **Cross-harness path-scoped rules:** Chochin reads both `.claude/rules` (`paths:` frontmatter) and `.agents/rules` (`trigger: glob` with `globs:`). For repos used with multiple harnesses, put shared rules in `.agents/rules` (Claude Code does not load `.agents/` natively, so Chochin delivers them there; `.claude/rules` reach `agy` through Chochin).
- **Fail-open by design:** Repositories without `.chochin.yaml` at their git root are completely untouched, gitignored files never trigger briefings, and unexpected hook errors never block tool calls. See [docs/known-limits.md](https://github.com/chikipipiki/chochin/blob/main/docs/known-limits.md) for shell-parsing rules, briefing budget sizing (`9,000` chars), and harness-specific trade-offs.

<p align="center">
  <img src="https://raw.githubusercontent.com/chikipipiki/chochin/main/assets/chochin-hono-l2.gif" alt="Chochin catching a real cross-adapter ADR constraint on a Hono PR" width="100%" />
</p>

## What It Looks Like

When an agent opens a file covered by an ADR (via `scope` glob or `// ADR <slug>:` marker), Chochin injects its decision once per session:

```text
# Agent reads src/auth/session.ts → post-read hook injects:
Records that apply to what you just read (told once; open `<slug>.md` or run `chochin show <slug>` only if you need the full record):
  stateless-jwt-sessions  [accepted]  Auth uses stateless signed JWTs — Do not add server-side session storage or cross-middleware state imports.  (scope src/auth/** matches src/auth/session.ts)
Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (maintain skill).
```

If an agent tries to edit a covered file cold without having seen the ADR yet, `PreToolUse` pauses the first edit once so it reads the constraint before writing:

```text
# Agent edits src/payments/webhook.ts cold → PreToolUse pauses once:
Edit paused once: read the records that apply to src/payments/webhook.ts (open `<slug>.md` or run `chochin show <slug>` only if you need the full record), then send the edit again, changed if it needs to be. These won't pause an edit again this session (`chochin for <path>` lists them).
  idempotent-webhook-handlers  [accepted]  Stripe webhooks must be idempotent — Key deduplication on event.id inside a DB transaction before mutating state.  (scope src/payments/**)
```

A file changed by a shell command (`sed -i`, a heredoc, a script) gets the same check once the command finishes:

```text
# Agent runs `sed -i 's/retry/backoff/' src/payments/webhook.ts` cold → PostToolUse reports once:
Records you haven't seen yet apply to src/payments/webhook.ts, which changed while your shell command ran (open `<slug>.md` or run `chochin show <slug>` only if you need the full record):
  idempotent-webhook-handlers  [accepted]  Stripe webhooks must be idempotent — Key deduplication on event.id inside a DB transaction before mutating state.  (scope src/payments/**)
Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (maintain skill).
If your command did not change a file (another session or tool in this worktree did), say so in one line and carry on; otherwise check your change against these records.
```

The trailing guidance ("Follow the accepted records…", or for undecided records "An undecided record is an open question…") is included only once per agent session; subsequent briefings carry each record's status inline.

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

### Try It in 30 Seconds (Throwaway Sandbox)

See the one-time `PreToolUse` pause and `chochin lint` in action without designing a taxonomy or touching an existing repo (each accepted record needs `status`, `date`, `tags`, a matching `scope`, a `# Title`, and the five non-empty sections below):

```sh
mkdir -p /tmp/chochin-quickstart/src /tmp/chochin-quickstart/docs/chochin/adr && cd /tmp/chochin-quickstart
git init -b main && printf 'export const ok = true;\n' > src/app.ts && git add src/app.ts

npx chochin init
npx chochin tags add core --covers "Core app behavior" --keywords app
cat > docs/chochin/adr/no-global-state.md <<'EOF'
---
status: accepted
date: 2026-12-24
tags: [core]
scope: ["src/**"]
---
# Avoid module-level mutable state

## Context
Shared globals cause order-dependent bugs across requests and tests.
## Decision
Pass dependencies explicitly instead of mutating module-level state.
## Why
Keeps handlers predictable, testable, and safe to run concurrently.
## Consequences
Constructors and handlers receive collaborators as parameters.
## Reuse
Inject shared clients from the entry point.
EOF
git add .chochin.yaml docs/chochin

export CHOCHIN_STATE_DIR="$PWD/.chochin-state"
PAYLOAD=$(printf '{"session_id":"qs","cwd":"%s","tool_name":"Edit","tool_input":{"file_path":"src/app.ts"}}' "$PWD")
printf '%s' "$PAYLOAD" | npx chochin hook pre-edit --harness claude   # 1st cold edit → denies once with 1-line summary
printf '%s' "$PAYLOAD" | npx chochin hook pre-edit --harness claude   # 2nd edit (same session) → empty stdout (allowed)
npx chochin lint                                                      # → 1 record(s): 0 error(s), 0 warning(s)
```

For Antigravity (`agy`), pass `--harness agy` with `{"conversationId":"qs","cwd":"...","toolCall":{"name":"edit_file","args":{"Path":"src/app.ts"}}}` — the first cold edit returns `{"decision":"deny","reason":"..."}` and the retry returns `{"decision":"allow"}`. Clean up with `rm -rf /tmp/chochin-quickstart`.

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
| [docs/hook-messages.md](https://github.com/chikipipiki/chochin/blob/main/docs/hook-messages.md) | Reference table and exact templates for every hook notification Chochin emits across the session lifecycle. |
| [docs/architecture.md](https://github.com/chikipipiki/chochin/blob/main/docs/architecture.md) | Layered codebase map, module inventory, inline & deferred hook flows, session locking, and extension cookbook. |
| [docs/known-limits.md](https://github.com/chikipipiki/chochin/blob/main/docs/known-limits.md) | Intentional trade-offs, briefing budget sizing (`9,000` chars vs harness caps), and Claude Code / Antigravity limits. |
| [docs/chochin/adr/](https://github.com/chikipipiki/chochin/tree/main/docs/chochin/adr) | Chochin's own Architecture Decision Records (governed by [docs/chochin/tags.yaml](https://github.com/chikipipiki/chochin/blob/main/docs/chochin/tags.yaml)). |
| [plugins/chochin/](https://github.com/chikipipiki/chochin/tree/main/plugins/chochin) | Single zero-install plugin package (Claude Code + Antigravity manifests, `hooks.json`, skills, and `lib/chochin.mjs`). |
| [chochin-benches](https://github.com/chikipipiki/chochin-benches) | Reproducible real-PR benchmark suite comparing `baseline`, `docs-tree`, and `chochin` ([RESULTS.md](https://github.com/chikipipiki/chochin-benches/blob/main/RESULTS.md)). |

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
