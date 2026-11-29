# chochin

Architecture decision records kept in the repo, for people and agents. A CLI writes and checks the
records; a Claude Code plugin briefs agents on the decisions behind the files they read and edit.

- **Session start:** the agent is told where the records are, to search them before introducing a mechanism,
  and how many questions are open; started above several repos, it's told which of them keep records.
- **Briefings:** after an agent reads a file, the records that apply to it (by `scope` glob or by an
  `ADR <slug>:` pointer in the file) come back with the output, each once per agent.
- **Pre-edit pause:** the first edit to a file under a record the agent hasn't seen is held once, with the
  records as the reason.
- **Stop check:** before the agent hands back, `chochin lint` runs, and long comments near its changes are
  flagged for classifying (when the repo turns that check on).

## Getting started

Needs Node 18+ and git. Cross-harness setup guides (Claude Code, Antigravity CLI `agy`, OpenCode) are in progress.

## Settings

All optional, in `.chochin.yaml`:

| Setting | Default | |
|---|---|---|
| `records` | `docs/adr` | Where the records and `tags.yaml` live. |
| `marker` | `ADR` | The word in code pointers: `// ADR <slug>: why`. |
| `skip` | none | Folders or files whose markers and comments are ignored, such as generated code. `.chochin.yaml` and `tools/chochin.mjs` are always ignored. |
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
npm run build    # writes plugin/lib/chochin.mjs; commit it, CI fails when it's stale
```
