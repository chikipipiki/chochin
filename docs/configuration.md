# Configuration & Development

## Getting Started

Chochin requires **Node 18+** and **git**.

The single plugin package at `plugins/chochin/` ships manifests for both **Claude Code** (`.claude-plugin/plugin.json`) and **Antigravity CLI (`agy`)** (`.antigravity-plugin/plugin.json` + root `hooks.json`), powered by one committed zero-install ESM bundle (`plugins/chochin/lib/chochin.mjs`).

- Initialize a repository via `/chochin:init` or `chochin init`
- Validate records in CI on every pull request with `npx chochin lint --base origin/<base branch>` (GitHub Actions: `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`, checkout with `fetch-depth: 0`); `--base` also flags deleted or renamed slugs and changed Decisions. Inside this repo, `node plugins/chochin/lib/chochin.mjs lint`
- List all CLI commands with `chochin help`

## `.chochin.yaml` Settings

All fields are optional. Place `.chochin.yaml` at the git root of each opted-in repository:

| Setting | Default | Description |
|---|---|---|
| `records` | `docs/chochin/adr` | Directory holding `<slug>.md` ADR records. |
| `tags` | `docs/chochin/tags.yaml` | Path to the closed tag vocabulary (defaults to `<records>/tags.yaml` when only `records` is set). |
| `marker` | `ADR` | Keyword prefix for in-code pointers: `// ADR <slug>: why`. |
| `skip` | `[]` | Folders, files or globs excluded from marker and comment scans (e.g., generated or vendored code). A plain entry skips that file or everything under that folder; an entry with glob characters (`skip: ["**/test/fixtures/**", "packages/*/generated/"]`) skips the files it matches and everything under the folders it matches, as `scope` globs match. Quote globs: YAML reads an unquoted value that starts with `*` as an alias, and lint reports it. `.chochin.yaml` and the tags file are always excluded. |
| `comments` | off | Presence of this block enables the near-change long-comment check on `Stop`. It reads `//` line comments in `.cs`, `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.tsp`, `.go`, `.rs`, `.java`, `.kt`, `.kts`, `.scala`, `.groovy`, `.dart`, `.swift`, `.php`, `.c`, `.cc`, `.cpp`, `.h`, `.hpp`, `.m` and `.mm` files, and `#` line comments in `.conf`, `.yml`, `.yaml`, `.sh`, `.bash`, `.zsh`, `.py`, `.rb`, `.toml`, `.ps1`, `.psm1`, `.tf`, `.r`, `.pl` and `Dockerfile`s; other files are not checked. |
| `comments.rule` | none | Repo-relative path to the comment-classification rule file named in `Stop` messages. |
| `comments.max-lines` | `2` | Comment blocks longer than this many lines are flagged. |
| `comments.near` | `13` | Comment blocks within this many lines of a diff hunk are checked. |
| `comments.why-tag` | `WHY:` | Prefix marking an intentional local why-comment (skipped when only near a change). |
| `comments.exempt` | `[]` | Comment prefixes ignored by the long-comment check (API docs, shebangs, and tool directives are always exempt). |
| `briefing.broad-files` | `30` | A record whose scope matches more tracked files than this is broad (in-code markers always brief; the pre-edit pause is unfiltered). Briefings list marker matches first, then undecided records, then accepted scope matches from the narrowest scope to the broadest. |
| `briefing.broad-on-read` | `all` | How broad records (over `briefing.broad-files`) behave after a whole-file read: `all` briefs them on read (specific records still come first in the budget, avoiding pre-edit pauses on read-then-edit files); `keywords` briefs them on read only when the file mentions a keyword of one of their tags, matched as `chochin search` matches (plurals, `camelCase` and `snake_case` parts: `listEndpoints` mentions `endpoint`); `skip` omits them on read so they fire only at the pre-edit pause or shell-change check. |
| `briefing.mass-change` | `30` | A shell call (or a background or cut-off one, compared at `Stop`) that changed more files than this, across the repos it touched, is told in one line, ``N files changed while your command ran, probably another session; `chochin for <path>` if any are yours``, instead of their records: no record is marked shown or queued, and the files are not noted as the session's own (so the `Stop` comment check skips them; lint still runs). The first edit of each file still pauses with its records. With several repos in play, the lowest setting among them applies. |

`chochin lint` validates `.chochin.yaml` and reports bad settings by name.

## Plugin Skills

- **`init`** (`/chochin:init`; `/init` on `agy`, `plugins/chochin/skills/init/SKILL.md`) — set up `.chochin.yaml` and `docs/chochin/tags.yaml` in one or more git repositories and triage initial `chochin lint` findings.
- **`maintain`** (`/chochin:maintain`; `/maintain` on `agy`, `plugins/chochin/skills/maintain/SKILL.md`) — record, supersede, resolve, deprecate, and repair ADRs, markers, tag keywords, and flagged comments.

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
