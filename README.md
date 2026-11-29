# chochin

Architecture decision records kept in the repo, for people and coding agents. A CLI writes and checks the
records; a cross-harness plugin (Claude Code and Antigravity `agy`) briefs agents on the decisions and
path-scoped rules behind the files they read and edit.

- **Session start:** the agent is told which repos keep records, how to invoke the `chochin` CLI, and to
  search records before introducing a mechanism.
- **Briefings:** after an agent reads a file, the records that apply to it (by `scope` glob or by an
  `ADR <slug>:` pointer in the file) and matching path-scoped rules are injected, each once per agent, with
  repo-relative paths so the agent can read full records directly.
- **Pre-edit pause:** the first edit to a file under a record the agent hasn't seen is held once, with the
  records as the reason.
- **Stop check:** before the agent hands back, `chochin lint` runs, and long comments near its changes are
  flagged for classifying (when the repo turns that check on).

## Getting started

Needs Node 18+ and git. The single plugin package at `plugins/chochin/` ships manifests for both Claude Code
(`.claude-plugin/plugin.json`) and Antigravity CLI `agy` (`.antigravity-plugin/plugin.json` + `hooks.json`),
with no per-repo vendoring required. Run `npx chochin lint` in CI (or `node plugins/chochin/lib/chochin.mjs lint`
from this repo).

## Settings

All optional, in `.chochin.yaml`:

| Setting | Default | |
|---|---|---|
| `records` | `docs/chochin/adr` | Where the ADR `.md` records live. |
| `tags` | `docs/chochin/tags.yaml` | Where the tag vocabulary lives (defaults to `<records>/tags.yaml` when only `records` is set). |
| `marker` | `ADR` | The word in code pointers: `// ADR <slug>: why`. |
| `skip` | none | Folders or files whose markers and comments are ignored, such as generated code. `.chochin.yaml` and the tags file are always ignored. |
| `comments` | off | The long-comment check; the block being present turns it on. |
| `comments.rule` | none | The prose on how to classify a flagged comment; named in the message. |
| `comments.max-lines` | `2` | A comment block longer than this is flagged. |
| `comments.near` | `13` | Blocks within this many lines of a change are flagged too. |
| `comments.why-tag` | `WHY:` | A block starting with it is a kept local why, skipped when only near a change. |
| `comments.exempt` | none | Comment starts that never count. API docs, shebangs and tool directives never do. |

`chochin lint` reports a bad setting by name. `chochin help` lists every command.

## Working on chochin

Developing needs Node 20+ (the tests run on vitest 4); CI also runs the built bundle on Node 18.

```sh
npm ci
npm test
npm run build    # writes plugins/chochin/lib/chochin.mjs; commit it, CI fails when it's stale
```
