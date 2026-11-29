# Configuration & Development

## Getting Started

Chochin requires **Node 18+** and **git**.

The single plugin package at `plugins/chochin/` ships manifests for both **Claude Code** (`.claude-plugin/plugin.json`) and **Antigravity CLI (`agy`)** (`.antigravity-plugin/plugin.json` + root `hooks.json`), powered by one committed zero-install ESM bundle (`plugins/chochin/lib/chochin.mjs`).

- Initialize a repository via the `chochin-init` skill or `chochin init`
- Validate records in CI with `npx chochin lint` (or `node plugins/chochin/lib/chochin.mjs lint` inside this repo)
- List all CLI commands with `chochin help`

## `.chochin.yaml` Settings

All fields are optional. Place `.chochin.yaml` at the git root of each opted-in repository:

| Setting | Default | Description |
|---|---|---|
| `records` | `docs/chochin/adr` | Directory holding `<slug>.md` ADR records. |
| `tags` | `docs/chochin/tags.yaml` | Path to the closed tag vocabulary (defaults to `<records>/tags.yaml` when only `records` is set). |
| `marker` | `ADR` | Keyword prefix for in-code pointers: `// ADR <slug>: why`. |
| `skip` | `[]` | Folders or files excluded from marker and comment scans (e.g., generated or vendored code). `.chochin.yaml` and the tags file are always excluded. |
| `comments` | off | Presence of this block enables the near-change long-comment check on `Stop`. |
| `comments.rule` | none | Repo-relative path to the comment-classification rule file named in `Stop` messages. |
| `comments.max-lines` | `2` | Comment blocks longer than this many lines are flagged. |
| `comments.near` | `13` | Comment blocks within this many lines of a diff hunk are checked. |
| `comments.why-tag` | `WHY:` | Prefix marking an intentional local why-comment (skipped when only near a change). |
| `comments.exempt` | `[]` | Comment prefixes ignored by the long-comment check (API docs, shebangs, and tool directives are always exempt). |

`chochin lint` validates `.chochin.yaml` and reports bad settings by name.

## Plugin Skills

- **`chochin-init`** (`plugins/chochin/skills/chochin-init/SKILL.md`) — set up `.chochin.yaml` and `docs/chochin/tags.yaml` in one or more git repositories and triage initial `chochin lint` findings.
- **`chochin-maintain`** (`plugins/chochin/skills/chochin-maintain/SKILL.md`) — record, supersede, resolve, deprecate, and repair ADRs, markers, tag keywords, and flagged comments.

## Working on Chochin

Development uses **Node 20+** (Vitest 4 + TypeScript strict mode); CI also verifies the shipped bundle on **Node 18**.

```sh
npm ci
npm run typecheck        # tsc --noEmit
npm run test:unit        # fast in-process Vitest suite (test/unit/)
npm run test:functional  # builds bundle and runs subprocess suite (test/functional/)
npm test                 # build + full unit & functional suite
npm run build            # writes plugins/chochin/lib/chochin.mjs (commit with src/ changes)
node plugins/chochin/lib/chochin.mjs lint
```

See [docs/architecture.md](architecture.md) for the codebase map, runtime hook flows, and extension cookbook.
