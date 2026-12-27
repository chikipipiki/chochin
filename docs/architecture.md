# Chochin Architecture Guide

This document is the contributor and code-reviewer reference for **Chochin** — a deterministic, path-scoped Architecture Decision Record (ADR) and scoped-rule context engine for coding agents.

---

## 1. System Overview & Design Invariants

Chochin solves monolithic `CLAUDE.md` / `AGENTS.md` context bloat in large repositories by briefing agents **just in time** with only the ADRs, stale markers, and scoped rules that apply to the files they read or edit, while providing a full ADR lifecycle CLI (`init`, `repos`, `list`, `search`, `for`, `show`, `refs`, `new`, `set`, `resolve`, `supersede`, `deprecate`, `lint`, `comments`, `tags`, `hook`).

Everything compiles into a **single committed Node 18+ ESM bundle** (`plugins/chochin/lib/chochin.mjs`) that serves Claude Code, Antigravity (`agy`), local terminals, and CI with zero user-side package installation.

### Core Architectural Invariants (ADRs)

Chochin dogfoods its own ADRs in `docs/chochin/adr/`. Every architectural decision below is an active invariant enforced by code and CI:

| Invariant | ADR | Summary | Primary Enforcement Points |
|---|---|---|---|
| **Single committed bundle** | [single-bundle-cross-harness-plugin.md](chochin/adr/single-bundle-cross-harness-plugin.md) | One Node 18+ ESM bundle (`plugins/chochin/lib/chochin.mjs`) + shared skills + thin provider manifests; no per-repo vendoring or POSIX wrapper scripts. | `scripts/build.ts`, `src/core/runtime.ts`, `.github/workflows/ci.yml` |
| **Briefed in proportion, within a budget** | [briefed-in-proportion-across-harnesses.md](chochin/adr/briefed-in-proportion-across-harnesses.md) | One `HookEngine` briefs reads, pauses first edits, and checks shell changes, inline (Claude) or deferred (`agy`), each hook output within one budget, told in proportion to what the agent saw. | `src/hooks/engine.ts`, `src/hooks/briefing.ts`, `src/hooks/state.ts`, `src/hooks/snapshot.ts`, `src/hooks/sources/adr.ts` |
| **Hooks fail open** | [hooks-fail-open.md](chochin/adr/hooks-fail-open.md) | Every adapter catches all runtime errors, exits `0`, and emits harness-valid no-op output (`""` on Claude; `{"decision":"allow"}` / `{}` on `agy`). Repos without `.chochin.yaml` are silent no-ops. | `src/hooks/adapters/base.ts`, `src/hooks/adapters/agy.ts`, `src/core/fs.ts` |
| **Checked at handover & CI; comments in own files; only checks block** | [checked-at-handover-only-checks-block.md](chochin/adr/checked-at-handover-only-checks-block.md) | `Stop` lints dirty repos and checks long comments only in the session's own files, blocking at most once per turn and only for those checks (shell changes alone are queued); CI runs `lint`. | `src/hooks/engine.ts`, `src/hooks/checks/`, `src/scan/markers.ts`, `src/scan/comments.ts` |
| **Permanent slugs & sibling tags** | [records-named-by-permanent-slugs.md](chochin/adr/records-named-by-permanent-slugs.md) | Records live under `docs/chochin/adr/<slug>.md` with sibling `docs/chochin/tags.yaml` (both overridable); filenames are permanent hyphenated slugs, never auto-numbered. | `src/core/config.ts`, `src/records/record.ts`, `src/records/repository.ts`, `src/records/lint.ts` |
| **Closed tag vocabulary & shared stemming** | [closed-tag-vocabulary.md](chochin/adr/closed-tag-vocabulary.md) | Records carry 1–3 tags from `tags.yaml`; `search` and `tags suggest` share whole-word stemmed matching (`buildStemSet`, `wordForms`, `matchesTerm`) with camelCase splitting and `## Reuse` boosting. | `src/vocab/stem.ts`, `src/vocab/vocabulary.ts`, `src/records/search.ts` |

---

## 2. Layered Module Map

Chochin enforces a **strict one-way dependency hierarchy** with **0 reverse dependencies** and **0 circular imports**. Lower layers never import from higher layers.

```mermaid
flowchart TB
    subgraph BUILD["Build & Packaging"]
        B_SCRIPT["scripts/build.ts (esbuild + version parity)"]
        B_OUT["plugins/chochin/lib/chochin.mjs (Node 18+ ESM bundle)"]
        B_SCRIPT --> B_OUT
    end

    subgraph L5["Layer 5: CLI Entry & Dispatch (src/cli/)"]
        CLI_IDX["index.ts (run, runHookCli, isMain)"]
        CLI_CMD["commands.ts (STANDALONE_COMMANDS, REPO_COMMANDS, dispatch)"]
        CLI_INIT["init.ts (init, repoList, CONFIG_TEMPLATE)"]
        CLI_IDX --> CLI_CMD
        CLI_CMD --> CLI_INIT
    end

    subgraph L4["Layer 4: Lifecycle Hook Engine & Adapters (src/hooks/)"]
        direction TB
        subgraph L4_ADAPT["adapters/"]
            H_AIDX["index.ts (ADAPTER_REGISTRY, createHarnessAdapter)"]
            H_ABASE["base.ts (BaseHarnessAdapter, HookRunner)"]
            H_ACL["claude.ts (ClaudeAdapter, defineCommand)"]
            H_AAGY["agy.ts (AgyAdapter, quotePath)"]
            H_AIDX --> H_ACL
            H_AIDX --> H_AAGY
            H_ACL --> H_ABASE
            H_AAGY --> H_ABASE
        end

        subgraph L4_ORCH["Core Hook Orchestration"]
            H_ENG["engine.ts (HookEngine, createDefaultHookEngine)"]
            H_BRIEF["briefing.ts (BriefingSource, Budget, enqueue, fitItems, renderBriefing, flush)"]
            H_STATE["state.ts (ISessionStore, FileSessionStore, PendingItem)"]
            H_WS["workspace.ts (locateRepos, canonicalDirs)"]
            H_SHELL["shell.ts (parseShellCommand, isChochinExecutable)"]
            H_RULES["rules.ts (matchScopedRules, splitGlobs)"]
        end

        subgraph L4_PLUG["Pluggable Sources & Stop Checks"]
            H_SADR["sources/adr.ts (AdrBriefingSource)"]
            H_SRUL["sources/rules.ts (ScopedRuleBriefingSource)"]
            H_CBASE["checks/base.ts (StopCheck, PreparedStopCheck)"]
            H_CLINT["checks/lint.ts (LintStopCheck)"]
            H_CCOM["checks/comments.ts (LongCommentStopCheck)"]
        end

        H_ACL --> H_ENG
        H_AAGY --> H_ENG
        H_ENG --> H_BRIEF
        H_ENG --> H_STATE
        H_ENG --> H_WS
        H_ENG --> H_SHELL
        H_ENG --> H_SADR
        H_ENG --> H_SRUL
        H_ENG --> H_CLINT
        H_ENG --> H_CCOM
        H_SADR --> H_BRIEF
        H_SADR --> H_STATE
        H_SRUL --> H_BRIEF
        H_SRUL --> H_RULES
        H_CLINT --> H_CBASE
        H_CCOM --> H_CBASE
        H_CCOM --> H_STATE
    end

    subgraph L3["Layer 3: ADR Domain (src/records/)"]
        R_REC["record.ts (AdrRecord, STATUSES, FRONTMATTER_KEYS)"]
        R_REPO["repository.ts (RecordRepository)"]
        R_VAL["validate.ts (scopeErrors, exemplarErrors, MAX_TAGS)"]
        R_SEARCH["search.ts (list, search, newestFirst)"]
        R_MATCH["match.ts (applicableTo, applicableToDiff, changedRecords, refs)"]
        R_LINT["lint.ts (lint, Finding, LintResult)"]
        R_FMT["format.ts (formatLine, formatStaleTarget, formatApplicable, formatMarkdown)"]

        R_REPO --> R_REC
        R_REPO --> R_VAL
        R_SEARCH --> R_REC
        R_MATCH --> R_REC
        R_MATCH --> R_REPO
        R_MATCH --> R_SEARCH
        R_LINT --> R_REC
        R_LINT --> R_REPO
        R_LINT --> R_VAL
        R_FMT --> R_REC
        R_FMT --> R_MATCH
    end

    subgraph L2A["Layer 2a: Tag Vocabulary & Stemming (src/vocab/)"]
        V_STEM["stem.ts (SLUG_RE, GENERIC_WORDS, wordForms, buildStemSet, matchesTerm)"]
        V_VOCAB["vocabulary.ts (Vocabulary, tagUsage)"]
        V_VOCAB --> V_STEM
    end

    subgraph L2B["Layer 2b: Source Scanners (src/scan/)"]
        S_MARK["markers.ts (scanMarkers, scanAllMarkers)"]
        S_COM["comments.ts (scanComments, longComments, changedComments, whyComments, blockKey)"]
    end

    subgraph L1["Layer 1: Core Infrastructure (src/core/)"]
        C_CFG["config.ts (findRoot, locate, readConfig, config, isSkippedPath)"]
        C_GIT["git.ts (git, repoRoot, reposUnder, listFiles, gitGrep)"]
        C_FS["fs.ts (readTextFile, parseFrontmatter, YAML_STYLE)"]
        C_PATH["paths.ts (toPosix, normalizeRepoPath, isWithinRoot, resolveFrom, resolveRealPath)"]
        C_ERR["errors.ts (CliError)"]
        C_REG["regex.ts (escapeRegExp)"]
        C_RUN["runtime.ts (bundlePath)"]
        C_SDIR["state-dir.ts (resolveStateDir, existingStateDir)"]
        C_USE["usage.ts (USAGE, renderUsage, readCommands)"]
        C_PICO["picomatch.d.ts (ambient module types)"]

        C_CFG --> C_GIT
        C_CFG --> C_PATH
        C_CFG --> C_ERR
        C_GIT --> C_ERR
    end

    CLI_IDX --> H_AIDX
    CLI_CMD --> L3
    CLI_CMD --> L2A
    CLI_CMD --> L2B
    CLI_CMD --> L1
    CLI_INIT --> R_LINT
    CLI_INIT --> L1

    H_SADR --> L3
    H_CLINT --> R_LINT
    H_CCOM --> S_COM
    H_SHELL --> V_STEM
    L4 --> L1

    L3 --> L2A
    L3 --> L2B
    L3 --> L1
    L2A --> L1
    L2B --> L1
    B_SCRIPT -.->|"entryPoint"| CLI_IDX
```

### Module & Class Inventory

Every source file in `src/` and `scripts/build.ts`:

#### Layer 1 — `src/core/` (Zero internal dependencies above `core/`)

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/core/config.ts` | `.chochin.yaml` discovery, schema validation, defaults, per-path repo location, and `skip` checks. | `CONFIG_FILE`, `DEFAULT_RECORDS`, `DEFAULT_TAGS`, `COMMENT_DEFAULTS`, `CommentsConfig`, `ChochinConfig`, `ConfigResult`, `LocatedPath`, `findRoot`, `locate`, `readConfig`, `config`, `recordDir`, `tagsFile`, `commentSettings`, `isSkippedPath` | Module-level `Map<string, CacheEntry>` keyed by `realpathSync.native(root)`, invalidated on `(mtimeMs, size)`; `comments.rule` existence on disk is checked fresh every call. |
| `src/core/errors.ts` | Typed CLI error carrying process exit code (`1` domain/runtime error, `2` usage/argument error). | `CliError` | Stateless. |
| `src/core/fs.ts` | TOCTOU-safe UTF-8 file reading (skips missing/non-regular files and binaries with NUL in first 8 KB) and Markdown YAML frontmatter splitting. | `YAML_STYLE`, `FrontmatterResult`, `readTextFile`, `parseFrontmatter` | Stateless. |
| `src/core/git.ts` | Thin synchronous `execFileSync("git", ...)` wrappers (`256 MB` maxBuffer, every call with `--no-optional-locks` so read-only calls never take `index.lock`, and `-c core.fsmonitor=false` so no fsmonitor hook from a repo's config runs; content filters such as git-lfs stay on, so `Stop`'s `git status` and diff still run a repo's clean filters, while the shell checks' `git ls-files` runs none; the comment check's diff passes `--no-ext-diff` and `--no-textconv`, so textconv is off and its hunks number the file's own lines), repo tree walking, `git grep -n -I -E -z`, and `git check-ignore -z --stdin` (`ignoredPaths`: the paths git ignores, a tracked file never). | `GitGrepMatch`, `git`, `repoRoot`, `reposUnder`, `listFiles`, `untrackedFiles`, `resolveHead`, `mergeBase`, `changedFiles`, `filesAt`, `showAt`, `gitGrep`, `ignoredPaths` | Module-level `rootCache` (`Map<string, string>`) memoizing canonical `realpathSync.native(cwd)` → git toplevel (re-validated via `existsSync(join(cached, ".git"))`). |
| `src/core/paths.ts` | Cross-platform (Linux/macOS/Windows) path normalization, root containment check, resolving a path against a given base (none: a relative path names nothing), and realpath resolution for existing and not-yet-created paths. | `toPosix`, `normalizeRepoPath`, `isWithinRoot`, `resolveFrom`, `existingDir`, `resolveRealPath` | Stateless. |
| `src/core/picomatch.d.ts` | Ambient TypeScript type definitions for the `picomatch` package. | `PicomatchOptions`, `Matcher`, default `picomatch` | Compile-time types only. |
| `src/core/regex.ts` | Literal string escaping for dynamic `RegExp` construction. | `escapeRegExp` | Stateless. |
| `src/core/state-dir.ts` | The hook state directory (`CHOCHIN_STATE_DIR`, else a private per-user dir under the OS temp dir) and its safety checks (no symlink, owned by the user, not group/world-writable on POSIX); in `core/` so `records/breadth.ts` can read it without importing `hooks/`. | `resolveStateDir`, `existingStateDir`, `getErrnoCode` | Stateless. |
| `src/core/runtime.ts` | Resolves the absolute filesystem path of `plugins/chochin/lib/chochin.mjs` whether running from TypeScript source or inside the built bundle. | `bundlePath` | Stateless. |
| `src/core/usage.ts` | Single source of truth for CLI help text (`USAGE`, rendered by `renderUsage` with the hook events and harnesses filled in) and filtered read-command extracts embedded into `SessionStart` briefings. | `USAGE`, `renderUsage`, `readCommands` | Stateless constant. |

#### Layer 2a — `src/vocab/` (Imports only `src/core/`)

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/vocab/stem.ts` | Slug regex, generic stopword set, English inflection stemmer (`wordForms`), camelCase-aware whole-word stem indexing (`buildStemSet`), and hyphenated phrase matching (`matchesTerm`). | `SLUG_RE`, `GENERIC_WORDS`, `wordForms`, `tokenizeQuery`, `buildStemSet`, `matchesTerm` | Stateless (`GENERIC_WORDS` frozen set). |
| `src/vocab/vocabulary.ts` | Closed tag vocabulary aggregate backed by `tags.yaml`: schema validation, reverse keyword lookup (`tagsForWord`), missing keyword detection (`nonKeywords`), prose-based tag ranking (`suggest`), and AST-preserving YAML mutations (`add`, `edit`, `mergeEntry`, `removeEntry`). | `Tag`, `TagSuggestion`, `TaggedItem`, `ProseItem`, `AddTagOptions`, `EditTagOptions`, `tagUsage`, `Vocabulary` | Per-instance in-memory `Map<string, Tag>` + `yaml` `Document` AST loaded per operation. |

#### Layer 2b — `src/scan/` (Imports only `src/core/`)

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/scan/markers.ts` | Extracts `<marker> <slug>:` code pointers from targeted files (`scanMarkers`) or the entire repo (`scanAllMarkers`, using `git grep` for tracked files + JS for untracked files). | `Marker`, `scanMarkers`, `scanAllMarkers` | Stateless (reads config via `config(root)`). |
| `src/scan/comments.ts` | Scans slash (`//`, `/* */`) and hash (`#`) comment blocks exceeding `max-lines`, skips API docs (`///`, `/** */`), shebangs (`#!`), tool directives, and configured `exempt` prefixes; supports diff/near-change filtering (`changedComments`), `WHY:` lookup (`whyComments`), and SHA-1 content identity (`blockKey`). | `CommentSyntax`, `CommentBlock`, `syntaxOf`, `scanComments`, `longComments`, `changedComments`, `whyComments`, `blockKey`, `formatBlock` | Stateless. |

#### Layer 3 — `src/records/` (Imports `core/`, `vocab/`, `scan/`)

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/records/record.ts` | Domain entity for a single ADR Markdown file: fence-aware `# Title` and `## Section` parser, typed frontmatter accessors, the one-line `summary` (`summaryLine`: first sentence outside code spans, capped at `SUMMARY_MAX`), the hook-briefing `decision` (`decisionLine`: full flattened `Decision`/`Context`, capped at `BRIEFING_DECISION_MAX`), guidance-stripped `prose`, and canonical-order YAML serializer (`serializeFrontmatter`, `serialize`). | `STATUSES`, `RecordStatus`, `FRONTMATTER_KEYS`, `Section`, `Exemplar`, `sectionContent`, `isRecordStatus`, `summaryLine`, `SUMMARY_MAX`, `decisionLine`, `BRIEFING_DECISION_MAX`, `AdrRecord` | Immutable-style parsed entity (`sections` mutable for `resolve`/`deprecate`). |
| `src/records/repository.ts` | Aggregate persistence and lifecycle mutations for ADR files: `loadAll`, `find`, `create`, `setFields`, `supersede`, `resolve`, `deprecate`, `mergeTag`, `removeTag`. | `CreateRecordOptions`, `SetFieldsOptions`, `SetFieldsResult`, `MergeTagResult`, `RecordRepository` | Stateless wrapper over `root`; reads/writes disk directly. |
| `src/records/validate.ts` | Reusable validation rules for `scope` globs (must match at least one repo file) and `exemplars` (max 3, path must exist, optional `symbol` must match whole word in file). | `MAX_TAGS`, `scopeErrors`, `exemplarErrors` | Stateless. |
| `src/records/search.ts` | Status/tag filtering, chronological `list`, and weighted offline `search` combining stemmed heading/section hits with `Vocabulary.tagsForWord` synonym expansion, each word's points weighted by its rarity `ln(1 + N / df)`. | `DEFAULT_STATUSES`, `STALE_STATUSES`, `RecordFilter`, `SearchMatch`, `newestFirst`, `list`, `search` | Stateless. |
| `src/records/match.ts` | Matches files or git diffs against ADR `scope` globs and in-code markers (`applicableTo`, `applicableToDiff`; with `nameFiles` a scope reason names the files its glob matched), classifies PR record transitions (`changedRecords`), expands directory paths (`expandPaths`), and locates all marker references (`refs`). | `Applicable`, `ApplicableOptions`, `StaleMarker`, `ApplicableResult`, `RecordChange`, `ChangedRecord`, `expandPaths`, `applicableTo`, `applicableToDiff`, `changedRecords`, `refs` | Stateless. |
| `src/records/lint.ts` | Full repository validator checking `.chochin.yaml`, `tags.yaml`, every record's slug/frontmatter/tags/links/pointers/sections, all code markers, unused tags, and optional `--base <ref>` slug permanence & `## Decision` drift. | `Finding`, `LintResult`, `LintOptions`, `lint` | Stateless. |
| `src/records/breadth.ts` | Breadth of a record's scope: tracked files (`git ls-files`) its globs match, for specific-first briefing order. | `scopeBreadths`, `breadthOf`, `resetBreadthCache` | Cached by HEAD per scope, in memory and under `<stateDir>/breadth/` (`existingStateDir` from `src/core/state-dir.ts`). |
| `src/records/format.ts` | Presentation formatters for one-line summaries (`formatLine`), stale marker descriptors (`formatStaleTarget`), `chochin for` CLI output (`formatApplicable`), and PR comment Markdown (`formatMarkdown`). | `formatLine`, `formatStaleTarget`, `formatMarkdown`, `formatApplicable` | Stateless. |

#### Layer 4 — `src/hooks/` (Imports `core/`, `vocab/`, `scan/`, `records/`)

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/hooks/briefing.ts` | Shared hook domain types (`HookEvent`, `HarnessContext`: `cliCmd`, `cliOnPath`, `skillName`, `delivery`, `nativeRuleDirs`, `nativeRulesOnShellView`, `searchNamesOnly`, `budget`, naming no harness; `SessionScope` with optional `parentSessionKey` for subagent file propagation, `BriefingSource` with an optional `keepsAfterCompaction`) and queue mechanics under the per-output budget (`enqueue`, `renderBriefing`, `fitItems`, `settle`, `deliver`, `flush`); renders get the agent's `shown` set (`BriefingRenderOptions.shown`) so once-per-agent guidance is not repeated, `renderBriefing` adding each source's rendered `marks` to it before the next source renders (one output tells the guidance once), and `settle` marks an item's `marks` with its keys; `BriefingRenderOptions.earlier` gives a flushed queue on an inline harness headers that name "files read earlier". | `HookEvent`, `DeliveryMode`, `BriefingMode`, `HarnessContext`, `SessionScope`, `BriefingInput`, `BriefingContribution`, `BriefingRenderOptions`, `BriefingSource`, `Budget` (from `HarnessContext.budget`), `Fitted`, `enqueue`, `unseen`, `renderBriefing`, `fitItems`, `settle`, `deliver`, `flush` | Pure functions operating on `SessionState`. |
| `src/hooks/state.ts` | `ISessionStore` interface, `SessionState` / source-owned open `PendingItem` (`{ sourceId, keys, marks?, data }`: `keys` deduplicate, `marks` are marked shown with the item without deduplicating it) schemas, and `FileSessionStore` with lockdir mutual exclusion, stale-lock recovery, atomic tmp+rename, and no-op write skipping. | `PendingItem`, `ShellSnapshot`, `SessionState`, `ISessionStore`, `FileSessionStore`, `seen`, `noteKnown`, `noteFiles`, `filesNoted` | On-disk JSON per `scopeKey` hash under `CHOCHIN_STATE_DIR` or `<tmpdir>/chochin-<uid>/`. |
| `src/hooks/workspace.ts` | Deduplicates workspace directories via `realpathSync.native` and locates opted-in Chochin repos at or up to 2 levels below workspace dirs. | `LocatedRepo`, `canonicalDirs`, `locateRepos` | Stateless. |
| `src/hooks/powershell.ts` | Small PowerShell read classifier for Claude Code's PowerShell tool: only `Get-Content` (`gc`, `cat`, `type`), `Select-String` printing lines and `git diff`/`git show` with content are reads; follows `Set-Location`, skips redirection targets; a `chochin show`/`new` (`chochin`, `node …/chochin.mjs`, `npx chochin`, after `&`) makes its slugs known by repo through `chochinArgStart`/`extractChochinSlugs` from `shell.ts`, its `-C` resolved against the current directory. `Get-Content` without a line count (`-TotalCount`, `-Head`, `-First`, `-Tail`, `-Last`) and not piped on is a whole view (`wholeFiles`). No PowerShell parser. | `parsePowerShellCommand` | Stateless per command. |
| `src/hooks/grep.ts` | Files grep-style output lines name (`<path>:<n>:`, `<path>:`, `<path>-<n>-` context lines), tried against each base directory: the output of a shell `grep -r`/`rg`/`git grep`, and Claude Code's Grep as its adapter reads it. | `contentLineFiles` | Stateless per call. |
| `src/hooks/shell.ts` | Quote-, escape-, redirect-, heredoc-, subshell-, and `cd`-aware shell command tokenizer extracting the existing files a command reads (an allow-list of content commands: `cat`, `head`, `tail`, `less`, `more`, `nl`, `bat`, `sed`, `awk`, `cut`, `sort`, `uniq`, `diff`, `jq`, `xxd`, `od`, `strings`, `tac`, `column`, `grep`/`rg` printing lines, git printing content; everything else, from `ls` and `cp` to test runners, linters, interpreters and build tools, is not a read; `env`, `sudo`, `time`, `nice`, `timeout` and `xargs` are classified by the command they run, and a command after `then`, `do`, `else`, `elif`, `if`, `while`, `until`, `{` or `!` by its own word) and ADR slugs passed to `chochin show` / `chochin new` (the commands that show or write a record whole; `refs`, `set` and the status commands mark nothing). Arguments are taken as the shell would expand them (`expandBraces`, `expandGlob`; a quoted word as written; a pattern that matches nothing passed as written, as bash does; `**/` as zero or more directories with `ParseShellOptions.globstar`, which the adapter sets, else as `*`), git's against its `-C` directory and `<rev>:<path>` as its path; a search (`grep`, `rg`, `git grep`) takes its files from the command's output when the adapter passes it (`ParseShellOptions.stdout`, `""` meaning it printed nothing: grep-style lines via `contentLineFiles`, limited to the files given when a list or glob was given; one named file, or several with `-h`/`--no-filename`, when it printed a line that is not an error; its arguments when the output is unknown; output that is only shell errors, `onlyShellErrors`, means nothing ran that printed: no files, no `wholeFiles`, no slugs), and a whole-tree patch (`git diff`, `git show <rev>`, `git log -p`) from `+++ b/<path>` headers via `diffHeaderFiles`. `wholeFiles` names the files shown whole (`cat`, `bat`, `less`, `more` not piped on), the only shell views that make a record file known; `searchFiles` the files only a search printed lines of (no other segment showed them); `viewedWhole` the one existing file a `cat`, `head` or `sed -n` (a line-range script only, without `-i`) segment shows, with no pipe and no output redirect (`>`, `>>`, `2>`, `2>&1`, `&>`). | `ParsedShellCommand`, `ParseShellOptions`, `onlyShellErrors`, `isChochinExecutable`, `chochinArgStart`, `extractChochinSlugs`, `parseShellCommand`, `expandBraces`, `expandGlob`, `diffHeaderFiles` | Stateless per command. |
| `src/hooks/snapshot.ts` | Which files a shell call changed: after it, `git ls-files -z --cached --others --exclude-standard` per root (read-only, no index lock) and an `lstat` of each listed file; those whose later of mtime and ctime is at or after the call's start time changed (a whole-second or two-second stamp is compared with the start time rounded down to that unit, a finer one exactly, less 20 ms of clock slack; one listing serves several start times of a root); opted-in roots of paths named in a command. | `fileTimes`, `changedSince`, `commandRoots` | Stateless (start times and roots live in agent state under `shell`; a background command's in session state under `background`). |
| `src/hooks/rules.ts` | Two-pass scoped rule loader & matcher across `.claude/rules` (`paths`) and `.agents/rules` (`trigger: glob` + brace-safe `splitGlobs`), deduplicating mirrored/symlinked rules by stripped-body SHA-256 hash and canonical realpath; each item carries the rule's title (first heading, else `description`); with `brief` (a partial read) an item is the compact line under its own `rulebrief` key, which the full item marks; a rule the harness loaded itself (`nativeRuleDirs`, for the `nativeFor` files) is marked under native keys (`rulenative:`, `rulenativepath:`, `isNativeRuleKey`) that a compaction keeps. | `RULES_SOURCE_ID`, `CLAUDE_RULES_DIR`, `RuleMatchOptions`, `RuleMatchResult`, `splitGlobs`, `matchScopedRules`, `isNativeRuleKey` | Stateless (re-reads rule files per hook invocation; per-file errors isolated). |
| `src/hooks/engine.ts` | Harness-agnostic lifecycle orchestrator implementing `onSessionStart`, `onPostRead`, `onPreEdit` (pause or first-write reminder), `onPreShell`, `onShellDenied` (drops the start time of a call that never ran), `onShellCall` (one call for a finished shell call: `onBackgroundShell` when it went on in the background, else `onPostShell`'s comparison, then the read briefing, each failing open on its own, under one budget), `onPreInvocation`, and `onStop` (compares the shell calls no post hook compared, namely ended background commands and held foreground calls unless `idle` is false, then the stop checks at a handover that is not a continuation, a continuation counting only without a `stopTurnKey`, since with one the `lastStopBlock` signature blocks once per turn and dirty repos; the shell-change messages go after the check lines when the checks block, and are queued for the next tool call otherwise, on `agy` its next `PreInvocation`), plus `createDefaultHookEngine` factory. A shell comparison over `briefing.mass-change` files (`massChange`) is one line, with no record and the files not noted; a read drops the files git ignores (`ignoredPaths`, failing open). Appends two internal sources: shell-change messages and notes. | `SessionStartParams`, `PostReadParams`, `PreEditParams`, `PreEditDecision`, `PreShellParams`, `PostShellParams`, `PostShellResult`, `ShellCallParams`, `ShellCallResult`, `BackgroundShellParams`, `DeniedShellParams`, `ShellKind`, `PreInvocationParams`, `StopParams`, `StopDecision`, `HookEngine`, `createDefaultHookEngine` | Delegates persistence to `ISessionStore`. |
| `src/hooks/sources/adr.ts` | `BriefingSource` (`id: "adr"`, `appliesOn: ["read", "edit"]`) collecting unseen applicable ADRs & stale markers, specific first (marker matches, undecided, then by scope breadth; broad scope-only records over `briefing.broad-files`, accepted or undecided, are briefed on read by default via `briefing.broad-on-read: all`, kept only when the file mentions a tag keyword via `buildStemSet`/`matchesTerm` under `keywords`, or omitted on read under `skip`), and rendering read/edit briefing blocks; with `searchNamesOnly`, a record only a search's lines drew by scope is named (`slug [status] title`) under its own header and `listedKey`, leaving `recordKey` unseen; the guidance after the records is told once per agent (`GUIDANCE_KEYS`, carried as item `marks`); each reason names what matched: a marker's file and line, and on a read or a several-file shell change the files a scope glob matched (`applicableTo(..., { nameFiles })`, at most two named). | `AdrBriefingSource`, `GUIDANCE_KEYS`, `recordKey`, `listedKey`, `staleKey` | Stateless. |
| `src/hooks/sources/rules.ts` | `BriefingSource` (`id: "rules"`, `appliesOn: ["read"]`) wrapping `matchScopedRules` (`nativeRuleDirs` counting for a file opened whole and, with `nativeRulesOnShellView`, for a shell command's `viewedWhole` files; not for other shell reads or content-mode Grep) and rendering rule bodies; `keepsAfterCompaction` keeps the native keys; a rule for a file seen in part (`BriefingInput.partial`: a shell read or content-mode Grep) is rendered as its path and title, and one that passes the budget by itself as its path and title with a request to read it (`compact`). | `ScopedRuleBriefingSource` | Stateless. |
| `src/hooks/checks/base.ts` | Pluggable `StopCheck` and `PreparedStopCheck` interfaces separating lock-free scanning from atomic lock-time key claiming. | `StopCheckInput`, `PreparedStopCheck`, `StopCheck` | Interface definitions only. |
| `src/hooks/checks/lint.ts` | `StopCheck` (`id: "lint"`) running `lint(root)` on dirty repos (never deduplicated across turns — `flagKeys: []`). | `LintStopCheck` | Stateless. |
| `src/hooks/checks/comments.ts` | `StopCheck` (`id: "comments"`) running `changedComments(root, "HEAD", near, files)` over the session's own files when `comments:` is enabled, deduplicating each comment block once per session via `seen(root, blockKey(b))`. | `LongCommentStopCheck` | Stateless (dedupe state stored in `SessionState.flagged`). |
| `src/hooks/adapters/base.ts` | `HookRunner` interface and `BaseHarnessAdapter<TInput>` abstract class implementing the fail-open `runFromStdin(event)` template method. | `HookRunner`, `BaseHarnessAdapter` | Holds `HookEngine` reference. |
| `src/hooks/adapters/claude.ts` | Thin Claude Code adapter (`delivery: "inline"`, `nativeRuleDirs: [".claude/rules"]`, `nativeRulesOnShellView: true`, `searchNamesOnly: true`, `budget` 9,000 below the 10,000-char hook cap, snake_case stdin/stdout; `CLAUDE_ENV_FILE` shell function injection via `defineCommand`, except on Windows, where PowerShell is the primary shell and the context's `cliCmd` is `node "<bundle>"` with `cliOnPath: false`; `subagent-start` answers `SubagentStart` with the session orientation; `post-failure` answers `PostToolUseFailure` with context only; `shell-denied` answers `PermissionDenied` (auto mode's denial) with nothing and drops the call's start time; Bash and PowerShell are the shell tools, their `tool_response.stdout` (empty included), or on `post-failure` `error` after its `Exit code N` line (`failedShellOutput`: `""` on an interrupt, a timeout or no exit-code line), the output a shell read's search files come from, its message blocking (`blocks`) only on `PostToolUse`, `globstar` from the hook's `SHELL`; Grep a read in content mode, its files parsed by `grepReadFiles`; `Stop` passes the ids `background_tasks` lists as running, or none when the field is missing, `stop_hook_active` as `alreadyContinuing`, and `prompt_id` as `stopTurnKey`, so the engine reads the flag only without one; the `PreToolUse` shell matcher names `Monitor` so a Monitor command arrives as itself and is ignored). | `ClaudeToolInput`, `ClaudeHookInput`, `ClaudeAdapterOptions`, `CLAUDE_BUDGET`, `claudeContext`, `shellGlobstar`, `grepReadFiles`, `failedShellOutput`, `claudeScope`, `runningTaskIds`, `defineCommand`, `ClaudeAdapter` | Holds `HookEngine` and `HarnessContext`. |
| `src/hooks/adapters/agy.ts` | Thin Antigravity (`agy`) adapter (`delivery: "deferred"`, `nativeRuleDirs: []`, `nativeRulesOnShellView: false`, `searchNamesOnly: true`, `cliOnPath: false`, `budget` 9,000 until agy's own limit is known, `globstar` via `shellGlobstar(env.SHELL)`, camelCase stdin/stdout, `injectSteps`; `agyScope` sets `parentSessionKey` from `rootConversationId` when distinct from `conversationId`; `Stop` maps `continuationActive` (else, when it is absent, `executionNum > 0`) to `alreadyContinuing`, `lastUserInput` to `stopTurnKey`, `terminationReason` and `fullyIdle !== false` to `handover`, `fullyIdle` to `idle`; a `run_command`'s output is its PostToolUse `result` after stripping optional truncation preview and `Duration:` headers and `Command exited with code N.` / `Command output:` lines (`agyShellOutput`, `agyShellFailed`)). | `AgyToolCall`, `AgyHookInput`, `AgyAdapterOptions`, `AGY_BUDGET`, `quotePath`, `agyContext`, `agyScope`, `agyShellOutput`, `agyShellFailed`, `AgyAdapter` | Holds `HookEngine` and `HarnessContext`. |
| `src/hooks/adapters/index.ts` | Adapter registry (`ADAPTER_REGISTRY`), type guards (`isHarnessName`, `isHookEvent`), and factory (`createHarnessAdapter`). | `HARNESS_NAMES`, `HOOK_EVENTS`, `isHarnessName`, `isHookEvent`, `createHarnessAdapter`, re-exports of adapters/interfaces | Static registry map. |

#### Layer 5 & Build — `src/cli/` and `scripts/`

| File | Responsibility | Key Exports | State / Caching |
|---|---|---|---|
| `src/cli/init.ts` | Harness-neutral repo initialization (`init` writes `.chochin.yaml` and `tags.yaml` without overwriting, then summarizes `lint`) and `repos` discovery (`repoList`). | `CONFIG_TEMPLATE`, `NEXT_STEPS`, `init`, `repoList` | Stateless. |
| `src/cli/commands.ts` | Typed `parseArgs` wrappers (`standaloneCommand`, `repoCommand` with optional positional repo location) and command registries (`STANDALONE_COMMANDS`, `REPO_COMMANDS`, `dispatch`). | `Io`, `CommandName`, `isCommand`, `dispatch` | Static command dispatch tables. |
| `src/cli/index.ts` | CLI entrypoint (`#!/usr/bin/env node`): `-C <dir>` flag recursion, `tags <sub>` normalization, `run()` error-to-exit-code mapping, `runHookCli()` dispatch, and `isMain()` symlink-safe guard. | `run` | Stateless. |
| `scripts/build.ts` | Build script checking version parity across `package.json`, `.antigravity-plugin/plugin.json`, and `.claude-plugin/plugin.json`, bundling `src/cli/index.ts` via `esbuild` into `plugins/chochin/lib/chochin.mjs`, verifying shebang/banner, and setting `0o755`. | Executable build script (`npm run build`) | Build-time only. |

---

## 3. Domain Model & Data Schemas

### Core Class & Interface Relationships

```mermaid
classDiagram
    direction LR

    class AdrRecord {
        +string slug
        +string file
        +string frontmatterRaw
        +Document doc
        +Record~string, unknown~ fm
        +string[] titles
        +Section[] sections
        +parse(slug, file, text)$ AdrRecord
        +title() string
        +status() RecordStatus
        +date() string
        +summary() string
        +tags() string[]
        +scope() string[]
        +prose() string
        +section(name) Section
        +serializeFrontmatter() string
        +serialize() string
    }

    class RecordRepository {
        +string root
        +recordFiles() string[]
        +loadAll() AdrRecord[]
        +find(slug) AdrRecord
        +create(slug, opts) string
        +setFields(cwd, slug, opts) SetFieldsResult
        +supersede(oldSlug, newSlug) void
        +resolve(slug, opts) void
        +deprecate(slug, opts) void
        +mergeTag(from, into) MergeTagResult
        +removeTag(name) void
    }

    class Vocabulary {
        +string root
        +string file
        +Map~string, Tag~ tags
        +string[] errors
        +load(root)$ Vocabulary
        +has(tag) boolean
        +tagsForWord(word) string[]
        +nonKeywords(text) string[]
        +assertKnown(tags) void
        +suggest(item, items, limit) TagSuggestion[]
        +add(name, opts) string[]
        +edit(name, opts) string[]
        +mergeEntry(from, into) object
        +removeEntry(name) void
    }

    class ISessionStore {
        <<interface>>
        +read(scopeKey) SessionState
        +update(scopeKey, fn) T
        +clearAgent(agentKey, keep?) void
    }

    class FileSessionStore {
        +string stateDir
        +read(scopeKey) SessionState
        +update(scopeKey, fn) T
        +clearAgent(agentKey, keep?) void
    }

    class BriefingSource {
        <<interface>>
        +string id
        +BriefingMode[] appliesOn
        +collect(input) BriefingContribution
        +render(items, ctx, opts) string
    }

    class AdrBriefingSource {
        +string id
        +BriefingMode[] appliesOn
        +collect(input) BriefingContribution
        +render(items, ctx, opts) string
    }

    class ScopedRuleBriefingSource {
        +string id
        +BriefingMode[] appliesOn
        +collect(input) BriefingContribution
        +render(items) string
        +compact(item) PendingItem
    }

    class StopCheck {
        <<interface>>
        +string id
        +prepare(input) PreparedStopCheck
    }

    class LintStopCheck {
        +string id
        +prepare(input) PreparedStopCheck
    }

    class LongCommentStopCheck {
        +string id
        +prepare(input) PreparedStopCheck
    }

    class HookEngine {
        -ISessionStore store
        -BriefingSource[] sources
        -StopCheck[] stopChecks
        +onSessionStart(params, ctx) string
        +onPostRead(params, ctx) string
        +onPreEdit(params, ctx) PreEditDecision
        +onPreShell(params) void
        +onShellDenied(params) void
        +onPostShell(params, ctx) PostShellResult
        +onBackgroundShell(params) boolean
        +onShellCall(params, ctx) ShellCallResult
        +onPreInvocation(params, ctx) string
        +onStop(params, ctx) StopDecision
    }

    class HookRunner {
        <<interface>>
        +string name
        +runFromStdin(event) void
    }

    class BaseHarnessAdapter {
        <<abstract>>
        #HookEngine engine
        +HarnessContext context
        #beforeStdin(event) void
        #readStdin() string
        +runFromStdin(event) void
        +handle(event, input)* string
        +noop(event)* string
    }

    class ClaudeAdapter {
        +HarnessName name
        #beforeStdin(event) void
        +handle(event, input) string
        +noop(event) string
    }

    class AgyAdapter {
        +HarnessName name
        +handle(event, input) string
        +noop(event) string
    }

    RecordRepository --> AdrRecord : parses and persists
    RecordRepository ..> Vocabulary : validates and merges tags

    ISessionStore <|.. FileSessionStore
    BriefingSource <|.. AdrBriefingSource
    BriefingSource <|.. ScopedRuleBriefingSource
    StopCheck <|.. LintStopCheck
    StopCheck <|.. LongCommentStopCheck

    HookEngine o-- ISessionStore : store
    HookEngine o-- BriefingSource : sources
    HookEngine o-- StopCheck : stopChecks
    AdrBriefingSource ..> RecordRepository : loadAll

    HookRunner <|.. BaseHarnessAdapter
    BaseHarnessAdapter <|-- ClaudeAdapter
    BaseHarnessAdapter <|-- AgyAdapter
    BaseHarnessAdapter --> HookEngine : delegates lifecycle events
```

### On-Disk Artifact Schemas

#### 1. `.chochin.yaml` (Repo Opt-In & Configuration)

Placed at the git repository root. Its presence opts the repo into Chochin; every key is optional (`{}` or an empty file uses all defaults):

```yaml
records: docs/chochin/adr        # Repo-relative dir (no leading/trailing / or ..). Default: docs/chochin/adr
tags: docs/chochin/tags.yaml     # Repo-relative file. Default: docs/chochin/tags.yaml (or <records>/tags.yaml if records is overridden without tags)
marker: ADR                      # Single word with no whitespace or colon (`/^[^\s:]+$/`). Default: ADR
skip:                            # Repo-relative files or directories skipped by marker & comment scans
  - test/
  - plugins/chochin/lib/chochin.mjs
comments:                        # Presence of this key (even empty `comments:`) enables LongCommentStopCheck
  rule: .agents/rules/comments.md  # Optional repo-relative file; existence is validated fresh on every readConfig()
  max-lines: 2                   # Integer >= 1; blocks > max-lines are flagged. Default: 2
  near: 13                       # Integer >= 0; also flag blocks within N lines of a diff hunk. Default: 13
  why-tag: "WHY:"                # Non-empty prefix identifying kept local-why blocks. Default: "WHY:"
  exempt: []                     # Additional comment prefixes to exclude (API docs, shebangs, directives always excluded)
```

#### 2. `docs/chochin/adr/<slug>.md` (ADR File)

Filename must satisfy `SLUG_RE` (`^[a-z0-9]+(-[a-z0-9]+)*$`). Frontmatter keys are serialized in `FRONTMATTER_KEYS` order (`status`, `date`, `tags`, `scope`, `exemplars`, `supersedes`, `superseded-by`):

```markdown
---
status: accepted                 # accepted | undecided | superseded | deprecated
date: 2026-11-29                 # Strict ISO date (YYYY-MM-DD)
tags: [hooks, quality]           # 1–3 tags declared in tags.yaml
scope:                           # Required (>= 1 glob) for accepted; validated against repo files
  - src/hooks/**
exemplars:                       # Optional, max 3; path must exist, optional symbol must match whole word
  - {path: src/hooks/engine.ts, symbol: HookEngine}
supersedes: []                   # Slugs this record supersedes (bidirectional link checked by lint)
superseded-by: null              # Slug replacing this record (non-null iff status == superseded)
---

# Exactly one H1 Title

## Context
...
## Decision
First sentence becomes `record.summary` for accepted/superseded/deprecated records (a sentence never ends inside a code span; the line is capped at `SUMMARY_MAX` chars at a word boundary).
## Why
...
## Consequences
...
## Reuse
Boosted (+2) alongside Context and Decision in `chochin search`.
```

Required leading `##` sections by status (extra sections may follow; HTML `<!-- ... -->` guidance comments are stripped before checking emptiness):
- `accepted` / `superseded`: `Context`, `Decision`, `Why`, `Consequences`, `Reuse`
- `undecided`: `Context` (first sentence becomes `summary`), `Options`, `Current state`
- `deprecated`: either the `accepted` set or the `undecided` set (usually followed by `## Deprecated` appended by `chochin deprecate`)

#### 3. `docs/chochin/tags.yaml` (Closed Tag Vocabulary)

```yaml
hooks:
  covers: agent lifecycle hooks, briefing delivery, session state, scoped rules, and fail-open behavior
  keywords:
    - adapter
    - agy
    - briefing
```

Validation & merge hygiene enforced by `Vocabulary`:
- Tag names match `SLUG_RE` and are kept alphabetically sorted on insert.
- Every tag requires non-empty `covers` and non-empty lowercase, non-duplicate, non-generic `keywords` (rejects words in `GENERIC_WORDS`).
- `Vocabulary.save()` forces block sequence style (`seq.flow = false`) and sorts `keywords` lexicographically so parallel PRs adding keywords merge cleanly.

#### 4. Session State JSON & Lockdir Protocol (`src/hooks/state.ts`)

State directory resolution:
1. `CHOCHIN_STATE_DIR` env var (resolved path — used by tests for isolation), or
2. `<os.tmpdir()>/chochin-<uid>` on POSIX (`mode: 0o700`) or `<os.tmpdir()>/chochin-user` on Windows.

On POSIX, every resolved state directory (including `CHOCHIN_STATE_DIR`) is verified via `lstatSync` to be a real directory (not a symlink) owned by `process.getuid()` with no group/world write bits (`(st.mode & 0o022) === 0`).

File path per `scopeKey`:
- `<stateDir>/chochin-session-<sha256(scopeKey).slice(0, 24)>.json`
- Lock directory: `<stateFile>.lock` (atomic `mkdirSync` with `mode: 0o700`)
- Temp write file: `<stateFile>.tmp.<pid>.<timestamp>.<rand>` (`mode: 0o600`, renamed atomically over `<stateFile>`)

```json
{
  "shown": [
    "/abs/repo\u0000hooks-fail-open",
    "/abs/repo\u0000stale:src/foo.ts:old-slug",
    "/abs/repo\u0000rule:a1b2c3d4e5f60718",
    "/abs/repo\u0000rulepath:/abs/repo/.agents/rules/comments.md"
  ],
  "flagged": [
    "/abs/repo\u0000src/foo.ts#9f86d081884c"
  ],
  "roots": [
    "/abs/repo"
  ],
  "pending": [
    {
      "sourceId": "adr",
      "keys": ["/abs/repo\u0000hooks-fail-open"],
      "data": {
        "entry": "adr",
        "line": "  hooks-fail-open  [accepted]  A hook that fails lets the agent carry on — ...  (docs/chochin/adr/hooks-fail-open.md; scope src/hooks/adapters/** matches src/hooks/adapters/claude.ts)",
        "status": "accepted"
      }
    },
    {
      "sourceId": "adr",
      "keys": ["/abs/repo\u0000stale:src/foo.ts:old-slug"],
      "data": {
        "entry": "stale",
        "line": "  stale marker src/foo.ts:12 names old-slug (superseded by new-slug); migrate it while you're here"
      }
    },
    {
      "sourceId": "rules",
      "keys": [
        "/abs/repo\u0000rule:a1b2c3d4e5f60718",
        "/abs/repo\u0000rulepath:/abs/repo/.agents/rules/comments.md"
      ],
      "data": {
        "file": ".agents/rules/comments.md",
        "body": "..."
      }
    }
  ],
  "lastStopBlock": "24-hex-char-sha256-of-turn-and-dirty-roots"
}
```

Every deduplication key is prefixed via `seen(root, key)` (`${root}\0${key}`) so identically named slugs, rules, or relative files in different repos never collide in multi-repo sessions.

---

## 4. Runtime Flows

### Flow A — Inline Harness (`ClaudeAdapter`)

Claude Code supports returning `additionalContext` directly on `PostToolUse` (`delivery: "inline"`) and loads `.claude/rules` natively (`nativeRuleDirs: [".claude/rules"]`), for a file opened whole and for the one file a `cat`, `head` or `sed -n` line range shows with no pipe or output redirect (`nativeRulesOnShellView`).

```mermaid
sequenceDiagram
    participant CC as Claude Code
    participant Adapter as ClaudeAdapter
    participant Engine as HookEngine
    participant Sources as Sources and Checks
    participant Store as FileSessionStore

    Note over CC,Store: 1. SessionStart
    CC->>Adapter: stdin JSON {session_id, cwd, source}
    Adapter->>Adapter: beforeStdin -> defineCommand(CLAUDE_ENV_FILE)
    Adapter->>Engine: onSessionStart({scope, workspaceDirs, isCompact}, ctx)
    opt source === "compact"
        Engine->>Store: clearAgent(agentKey, keepsAfterCompaction) (shown, but the rules Claude Code loaded itself; the queue, never shown, and held shell start times stay)
    end
    Engine->>Engine: locateRepos(workspaceDirs) + format orientation
    Engine-->>Adapter: orientation text
    Adapter-->>CC: stdout {hookSpecificOutput: {hookEventName: "SessionStart", additionalContext}}
    Note right of Adapter: SubagentStart: the same orientation as {hookEventName: "SubagentStart", additionalContext}, clearing nothing

    Note over CC,Store: 2. PreToolUse Bash|PowerShell|Monitor, then PostToolUse (Read / Grep / Bash / PowerShell), PostToolUseFailure (Bash / PowerShell) or PermissionDenied (auto mode)
    CC->>Adapter: PreToolUse Bash|PowerShell|Monitor {tool_name, tool_use_id, tool_input.command}
    Adapter->>Engine: onPreShell (Bash / PowerShell only) -> agent state shell[tool_use_id] = {at: now, roots in play} [no git]
    Note right of Adapter: Monitor gets no post hook, so it is named in the matcher only to arrive as itself and be ignored
    opt PermissionDenied Bash|PowerShell|Monitor (auto mode denied the call, which never runs)
        Adapter->>Engine: onShellDenied({scope, toolUseId}) -> drop shell[tool_use_id] uncompared; stdout ""
    end
    Note right of Adapter: a denial at the permission dialog has no event: its start time stays and is compared at Stop
    CC->>Adapter: stdin JSON {session_id, agent_id, tool_name, tool_use_id, tool_input, cwd}
    alt Bash / PowerShell
        Adapter->>Engine: onShellCall({scope, toolUseId, taskId: tool_response.backgroundTaskId unless failed, command, shellKind, output: tool_response.stdout, or on PostToolUseFailure failedShellOutput(error) (after the Exit code N line; "" on an interrupt or timeout), blocks: not failed, globstar, cwd}, ctx)
        Engine->>Engine: budget = new Budget(ctx.budget) [one per hook output]
        alt taskId (run_in_background, or moved there past its timeout or to deliver a message)
            Engine->>Engine: onBackgroundShell -> session state background[taskId]
        else
            Engine->>Engine: onPostShell: changedSince(root, at) per root [git ls-files + lstat] -> over briefing.mass-change files: one line, nothing noted, shown or queued; else update(sessionKey: note files) first, then edit-mode items (a blocking message leads "Records you haven't seen yet apply to <files>"), first-write reminders for the other files
        end
        Engine->>Engine: onPostRead(shellCommand, ...): parseShellCommand(command, cwd, {stdout, globstar}) or parsePowerShellCommand(command, cwd) -> files + wholeFiles + searchFiles + viewedWhole + knownSlugsByRoot (none when the output is only shell errors)
    else Read / Grep
        opt tool_name === "Grep"
            Adapter->>Adapter: grepReadFiles(tool_input, tool_response, cwd) [content mode only]
        end
        Adapter->>Engine: onPostRead({scope, files, search, cwd}, ctx)
    end
    Engine->>Engine: locate(cwd, file) per path -> record files seen whole (Read, cat/bat/less/more, Get-Content) into knownByRoot; record files seen in part dropped; files git ignores dropped (ignoredPaths: one git check-ignore per root, failing open)
    Engine->>Store: read(agentKey) [lock-free snapshot]
    Engine->>Sources: collect(mode="read") [outside lock, nativeRuleDirs=[".claude/rules"] for a file opened whole (Read) and for viewedWhole; records only searchFiles drew by scope named only]
    Sources-->>Engine: computedItems + silentShownKeys
    Engine->>Store: update(agentKey, noteKnown + flush the queue + deliver this call's items under budget) [short lock]
    Note right of Store: Queued items first, under headers naming "files read earlier"; this call's items queue behind any leftover; what does not fit stays pending, unmarked
    Store-->>Engine: rendered briefing text (or null)
    Engine-->>Adapter: {block: shell-change message, notes: queued items + reminders, briefing}
    Adapter-->>CC: stdout {decision: "block", reason, hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext}} (or "")
    Note right of Adapter: PostToolUseFailure: no decision; everything goes in additionalContext

    Note over CC,Store: 3. PreToolUse (Edit / Write / MultiEdit / NotebookEdit)
    CC->>Adapter: stdin JSON {session_id, agent_id, tool_input.file_path, cwd}
    Adapter->>Engine: onPreEdit({scope, files, cwd}, ctx)
    Engine->>Store: read(agentKey) + read(sessionKey) [lock-free]
    Engine->>Sources: AdrBriefingSource.collect(mode="edit") [outside lock, rules skipped]
    Engine->>Store: update(agentKey: pause under budget) + update(sessionKey: add roots + files unless paused, clear lastStopBlock)
    alt unseen ADRs or stale markers found
        Engine-->>Adapter: {deny: true, reason: queued items + "Edit paused once" block}
        Adapter-->>CC: stdout {hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason}}
    else all already shown, first write to this file, a record not yet named in a reminder
        Engine-->>Adapter: {deny: false, context: queued items + "<file>: records in force: <records not yet named> (+N named earlier)"} [one budget; each record named once per agent]
        Adapter-->>CC: stdout {hookSpecificOutput: {hookEventName: "PreToolUse", additionalContext}} [no permissionDecision]
    else nothing new (every record in force already named)
        Adapter-->>CC: stdout ""
    end

    Note over CC,Store: 4. Stop
    CC->>Adapter: stdin JSON {session_id, cwd, prompt_id, stop_hook_active, background_tasks}
    Adapter->>Engine: onStop({scope, workspaceDirs, alreadyContinuing: stop_hook_active, stopTurnKey: prompt_id (with a session), runningTasks: undefined when background_tasks is missing}, ctx)
    opt foreground start times still held (a call cut off, e.g. cancelled or denied at the dialog: no post hook came)
        Engine->>Engine: changedSince(one listing per repo) -> update(agentKey: drop them), update(sessionKey: note files unless a mass change)
    end
    opt background start times whose task is not listed as running
        Engine->>Engine: changedSince(earliest time, one listing per repo) -> update(sessionKey: drop them, note files unless a mass change)
    end
    opt alreadyContinuing and no stopTurnKey (no prompt_id: the flag is set after any Stop hook's block)
        Engine->>Store: update(agentKey: queue the shell-change messages + reminders for the next tool call)
        Adapter-->>CC: stdout ""
    end
    Engine->>Store: read(sessionKey) -> merge homeRoots + snapshot.roots
    Engine->>Engine: filter dirtyRepos via git --no-optional-locks status --porcelain
    Engine->>Engine: stopSig = sha256(stopTurnKey + dirtyRoots)[:24] when keyed
    opt snapshot.lastStopBlock === stopSig (this turn already blocked on these repos, nothing written since)
        Note right of Engine: checks skipped; the shell-change messages are queued and the Stop passes
    end
    Engine->>Sources: LintStopCheck.prepare() + LongCommentStopCheck.prepare() [outside lock]
    Note right of Engine: one budget: lint lines (whole) reserved first
    Engine->>Store: update(sessionKey: claim the comment flagKeys whose lines fit what is left; the rest wait for the next Stop; lastStopBlock = stopSig)
    alt lint errors or new long comments
        opt files changed by held foreground calls or ended background commands
            Engine->>Store: update(agentKey: shell-change messages + reminders for the other files under the budget left; rest queued)
        end
        Engine-->>Adapter: {block: true, reason: lint lines + comment lines + shell messages}
        Adapter-->>CC: stdout {decision: "block", reason}
    else clean
        Engine->>Store: update(agentKey: queue the shell-change messages + reminders for the next tool call)
        Adapter-->>CC: stdout ""
    end
```

### Flow B — Deferred Harness (`AgyAdapter`)

Antigravity (`agy`) ignores context returned from `PostToolUse` and instead injects system messages via `PreInvocation` (`delivery: "deferred"`, `nativeRuleDirs: []`). `AgyAdapter` always outputs valid JSON (`{}` or `{"decision":"allow"}` on no-op/error).

```mermaid
sequenceDiagram
    participant AGY as Antigravity (agy)
    participant Adapter as AgyAdapter
    participant Engine as HookEngine
    participant Store as FileSessionStore

    Note over AGY,Store: 1. SessionStart
    AGY->>Adapter: stdin JSON {conversationId, workspacePaths, cwd, isCompact}
    Adapter->>Engine: onSessionStart({scope, workspaceDirs, isCompact}, ctx)
    Engine-->>Adapter: orientation text (cliCmd = node '<bundle>')
    Adapter-->>AGY: {injectSteps: [{systemMessage: {systemMessage: text}}]} (or {})

    Note over AGY,Store: 2. PostToolUse (read_file / view_file / run_command)
    AGY->>Adapter: stdin JSON {conversationId, toolCall, workspacePaths, cwd}
    alt run_command (start time stored at PreToolUse pre-shell, which answers {}, paired by toolCall.id or command hash; its roots from args.Cwd, else the input's cwd)
        Adapter->>Engine: onShellCall({scope, toolUseId, command, output: result without its exit-code / output lines, globstar: false, cwd: args.Cwd ?? cwd}, ctx) -> enqueue shell-change items or reminders, unmarked, then the read
    else read_file / view_file
        Adapter->>Engine: onPostRead({scope, files, cwd}, ctx)
    end
    Engine->>Engine: collect AdrBriefingSource + ScopedRuleBriefingSource [outside lock]
    Engine->>Store: update(agentKey, noteKnown + enqueue ONLY)
    Note right of Store: Items sit in state.pending (NOT marked shown yet)
    Adapter-->>AGY: {}

    alt Same-turn Edit BEFORE next PreInvocation
        AGY->>Adapter: PreToolUse (edit_file / write_file / replace_file_content)
        Adapter->>Engine: onPreEdit({scope, files, cwd}, ctx)
        Engine->>Store: update(agentKey: record root + file, clear lastStopBlock, pause under budget)
        Adapter-->>AGY: {decision: "deny", reason: queued items + "Edit paused once..."}
        Note right of Store: Rendered items are now in shown; queued copies of paused records are dropped
    end

    Note over AGY,Store: 3. PreInvocation (before next model call)
    AGY->>Adapter: stdin JSON {conversationId}
    Adapter->>Engine: onPreInvocation({scope}, ctx)
    Engine->>Store: read(agentKey) [lock-free fast path]
    alt pending.length === 0
        Engine-->>Adapter: null (no lock acquired)
        Adapter-->>AGY: {}
    else pending items queued
        Engine->>Store: update(agentKey, flush(state, sources, ctx, new Budget(ctx.budget)))
        Note right of Store: Renders pending in order under the budget, marks only those shown, keeps the rest
        Note right of Store: Queued first-write reminders name each record once per agent, however many files they cover
        Engine-->>Adapter: briefing text
        Adapter-->>AGY: {injectSteps: [{systemMessage: {systemMessage: text}}]}
    end

    Note over AGY,Store: 4. Stop (single block per turn)
    AGY->>Adapter: stdin JSON {conversationId, workspacePaths, fullyIdle, continuationActive, executionNum, terminationReason, lastUserInput}
    Adapter->>Engine: onStop({scope, workspaceDirs, alreadyContinuing: continuationActive if boolean, else executionNum>0, handover: (terminationReason absent or "NO_TOOL_CALL") && fullyIdle !== false, idle: fullyIdle, stopTurnKey: lastUserInput}, ctx)
    Note right of Engine: idle false (non-daemon work still running) gives handover false and keeps held shell calls uncompared; no handover queues what it finds and allows without running checks; a continuation is read only without a stopTurnKey (no conversationId or empty lastUserInput)
    Engine->>Engine: stopSig = sha256(stopTurnKey + dirtyRoots)[:24]
    alt snapshot.lastStopBlock === stopSig
        Engine->>Store: update(agentKey: queue held calls' shell-change messages for the next PreInvocation)
        Engine-->>Adapter: {block: false} (prevents infinite Stop loop)
        Adapter-->>AGY: {decision: "allow"}
    else new lint errors or new long comments
        Engine->>Store: update(sessionKey: claim flagKeys + set lastStopBlock = stopSig)
        Engine-->>Adapter: {block: true, reason: check lines, then held calls' shell-change messages in what is left}
        Adapter-->>AGY: {decision: "continue", reason}
    else clean
        Engine->>Store: update(agentKey: queue held calls' shell-change messages for the next PreInvocation)
        Adapter-->>AGY: {decision: "allow"}
    end
```

### Flow C — Session Locking, Multi-Repo & Subagent Isolation

1. **Two-Scope State Isolation (`agentKey` vs `sessionKey`):**
   - `agentKey` owns `shown`, `pending`, and pending shell start times (`shell`, `{at, roots}` keyed by tool call id). On Claude Code, `claudeScope()` sets `agentKey = "${session_id}\0${agent_id}"` when `agent_id` is present (subagents) and `sessionKey = session_id`. Each parallel subagent receives its own briefings independently. On `agy`, `agentKey === sessionKey === conversationId`, and `agyScope()` sets `parentSessionKey` to `rootConversationId` when distinct from `conversationId`, so subagent-written files propagate to the parent session's `Stop` check while each subagent's own `Stop` checks only its own files.
   - `sessionKey` owns `roots`, `files` (per root, what the session wrote with edit tools or shell commands), `background` (start times of shell commands still running in the background, keyed by task id, so a subagent's command is compared at the parent's `Stop`; dropped after a day), `flagged`, and `lastStopBlock`. When a Claude subagent edits a file in another repo, `onPreEdit` records the repo and file on `sessionKey` so the parent session's `Stop` hook still validates it; a paused edit records nothing until it is sent again.
2. **Per-Path Repo Resolution (`locate()`):**
   - Hooks never assume files belong to the session `cwd`. Every file path is resolved via `locate(baseCwd, file)`: finds the nearest existing ancestor directory (`existingDir`), canonicalizes with `realpathSync.native` (`resolveRealPath`), resolves the opted-in git root (`findRoot` checking `.chochin.yaml`), verifies containment (`isWithinRoot` — safely allowing filenames like `..env`), and normalizes slashes to POSIX `/`.
3. **Lock-Free Compute + Short Atomic Lock:**
   - All slow work (git subprocesses, filesystem walks, YAML parsing, glob matching, marker/comment scanning, `lint`) executes **outside** `FileSessionStore.update()` against a lock-free `store.read()` snapshot.
   - `FileSessionStore.update()` acquires `<stateFile>.lock` via atomic `mkdirSync`, polls every `5 ms` using `Atomics.wait` (zero busy-wait CPU burn), recovers crashed locks older than `5000 ms` by atomically renaming the lock dir before removing it, and times out after `250 ms` by throwing (which `BaseHarnessAdapter.runFromStdin` catches to **fail open** without performing an unlocked write).
   - Inside the lock, state is re-read, mutated in memory (re-checking `shown`/`flagged`/`lastStopBlock` against live state so concurrent tool calls never double-brief), serialized, and **only written if `after !== before`**. Writes go to a `0o600` temp file renamed atomically over the target, retrying up to `5` times (`5 ms` backoff) on Windows `EPERM`/`EACCES`.
4. **Two-Pass Scoped Rules & Mirror Deduplication (`src/hooks/rules.ts`):**
   - **Pass 1 (`nativeRuleDirs`):** On a file opened whole (e.g. Claude `Read`), and with `nativeRulesOnShellView` (Claude) on the one file a `cat`, `head` or `sed -n` line-range segment shows with no pipe or output redirect (`viewedWhole`, passed as `nativeFor`), rules in `nativeRuleDirs` (`.claude/rules`) that match those files are **not injected** — instead their native keys (`rulenative:<sha256(trimmedBody)[:16]>` and `rulenativepath:<realPath>`) are added to `silentShownKeys`. A compaction keeps these keys (`keepsAfterCompaction`), since Claude Code re-attaches the rules for the files the compaction names; a rule it does not re-attach is told again only once a Read or Edit loads it.
   - **Pass 2 (every other matching rule):** Matching rules from non-native directories (`.agents/rules` on Claude; both dirs on `agy`), and native-dir rules on any other shell read or content-mode Grep, or matched only by files outside `nativeFor`, are injected only if none of their body-hash key (`rule:…`), realpath key (`rulepath:…`) or native keys is already in `shown`. Mirrored or symlinked rules between `.claude/rules` and `.agents/rules` are therefore never injected twice.
   - **Compact on partial reads:** a rule matched by a shell read or a content-mode Grep (`BriefingInput.partial`, `RuleMatchOptions.brief`) is told as `--- <path>: <title> (read this rule file before changing what it covers)`, not its body, under its own key (`rulebrief:<hash>`) and none of the full item's, so it is told compact once and a later direct read of a covered file, on a harness that does not load the rule natively, still tells the full text once. The full item marks the `rulebrief` key when it renders (item `marks`), so a later shell read adds no compact line; a compact line queued beside the full text in one output is dropped.
   - `.agents/rules` strictly requires `trigger: glob` and parses `globs` (or `glob`, which agy accepts too) with `splitGlobs()` (brace-depth-0 comma split so `**/*.{ts,tsx}, src/**/*.js` stays intact); `always_on`, `manual`, and frontmatter-less files are ignored.

### Flow D — Search, Stemming & Marker Scanning

#### Offline Synonym-Bridged Search (`src/vocab/stem.ts` + `src/vocab/vocabulary.ts` + `src/records/search.ts`)

```mermaid
flowchart LR
    Q["Query text (e.g. 'idp retries withSession')"] --> TOK["tokenizeQuery() -> lowercase, trim punctuation, keep internal '-'"]
    TOK --> STOP["Filter GENERIC_WORDS"]
    STOP --> LOOP["For each filtered record & query term"]

    LOOP --> H["Slug + Title: buildStemSet() + matchesTerm()"]
    H -->|hit| SH["+3 score"]

    LOOP --> P["Primary sections (Decision, Context, Reuse): buildStemSet() + matchesTerm()"]
    P -->|hit| SP["+2 score"]
    P -->|miss| V["Vocabulary.tagsForWord(term) intersected with record.tags"]
    V -->|hit| SV["+2 score + record viaTags"]

    LOOP --> R["Remaining sections (Why, Consequences, etc.): buildStemSet() + matchesTerm()"]
    R -->|hit| SR["+1 score"]

    SH --> RANK["Score = sum over words of points x ln(1 + N / df); sort by score desc, then newestFirst (date desc, slug asc)"]
    SP --> RANK
    SV --> RANK
    SR --> RANK
```

- `wordForms(word)` produces inflected base forms (`ies → y`, `es`, `s` excluding `ss`, `ied → y`, `ed`/`ing` with `+e` and doubled-consonant stripping like `running → run`).
- `buildStemSet(text)` tokenizes on non-alphanumerics and splits `camelCase` / `PascalCase` identifiers (`withSession` indexes `withsession`, `with`, and `session`) so whole-word matching finds code symbols without false substring hits (`log` never matches `dialog`).
- `Vocabulary.suggest()` reuses the exact same `buildStemSet` + `matchesTerm` pipeline so `chochin tags suggest <slug>` and `chochin set --tags` agree with `chochin search`.
- `search` multiplies each query word's field points by its rarity, `ln(1 + N / df)` (N records searched after the status/tag filter, df of them the word matches in any field or through an own tag), sums over the words, and sorts by that score, then newest first: two rare words outrank three common ones, and a word in every record weighs least, ln 2 (its matches rank by their points). The CLI prints the 10 best, then "… and N more: chochin search <text> --all"; `--all` prints every match. `SearchMatch.share` is the score over what a record with every query word in every field would score; `chochin new` names at most 5 records with a share of at least a third.
- `Vocabulary.nonKeywords(text)` reports query terms that matched no tag and are not generic, prompting users to grow `tags.yaml` when a search term leads to a record through another path.

#### Accelerated Marker Scanning (`src/scan/markers.ts` + `src/core/git.ts`)

1. Targeted scans (`applicableTo` during hooks and `chochin for`) call `scanMarkers(root, existingFiles)`, reading only the requested non-skipped files via `readTextFile()`.
2. Full-repository scans (`chochin lint`, `chochin refs`) call `scanAllMarkers(root)`:
   - Runs `git -c core.quotepath=false grep -n -I -E -z --no-color --no-column -- "<marker> [a-z0-9]+(-[a-z0-9]+)*:"` over all tracked files (`-I` skips binaries natively in C).
   - Filters hits through `isScanned(cfg, file)` (excluding `cfg.records/`, `cfg.tags`, `.chochin.yaml`, and configured `skip:` entries) and runs the exact JS `(?<!\w)<marker> (<slug>):` regex (`extractLineMarkers`) on each matched line (stripping trailing `*/` or `-->`).
   - Scans only `untrackedFiles(root)` in JS via `scanFile()`.
   - If `gitGrep()` returns `null` (git grep unavailable), seamlessly falls back to `scanMarkers(root, listFiles(root))`.

### Flow E — CLI Dispatch & Build Pipeline

```mermaid
flowchart LR
    ARGV["process.argv"] --> MAIN{"isMain() in src/cli/index.ts"}
    MAIN -->|"args[0] === 'hook'"| HCLI["runHookCli() -> parseArgs(--harness) -> createHarnessAdapter(harness).runFromStdin(event)"]
    MAIN -->|"all other commands"| RUN["run(argv, io)"]
    RUN -->|"-C <dir>"| RUN
    RUN -->|"tags [sub]"| NORM["Normalize to 'tags list|suggest|add|edit|merge|remove'"]
    NORM --> DISP["dispatch() in src/cli/commands.ts"]
    RUN --> DISP
    DISP -->|"repos, init"| STAND["STANDALONE_COMMANDS (standaloneCommand)"]
    DISP -->|"list, search, for, show, refs, new, set, supersede, deprecate, resolve, lint, comments, tags *"| REPO["REPO_COMMANDS (repoCommand + optional locatePositionals)"]
    DISP -.->|"throws CliError(msg, code)"| ERR["exitCode 1 (error) or 2 (usage + USAGE)"]
```

#### Build Pipeline (`scripts/build.ts`)

Running `npm run build` (`tsx scripts/build.ts`):
1. Reads `version` from `package.json` and verifies exact version parity with `plugins/chochin/.antigravity-plugin/plugin.json` and `plugins/chochin/.claude-plugin/plugin.json`.
2. Invokes `esbuild` with `entryPoints: ["src/cli/index.ts"]`, `bundle: true`, `platform: "node"`, `format: "esm"`, `target: "node18"`, outputting `plugins/chochin/lib/chochin.mjs`.
3. Injects a JS banner containing `// chochin <version>` and `import { createRequire } from "node:module"; const require = createRequire(import.meta.url);` (required because CommonJS `picomatch` calls `require()` inside the ESM bundle).
4. Verifies the built file starts with `#!/usr/bin/env node\n`, includes `// chochin <version>`, and runs `chmodSync(outfile, 0o755)`.

---

## 5. Plug-and-Play Extension Cookbook

### 1. Adding a New Harness Adapter (e.g., OpenCode)

1. **Implement the adapter** in `src/hooks/adapters/<name>.ts`:
   - Subclass `BaseHarnessAdapter<YourHookInput>`.
   - Provide `readonly name = "<name>" as const` and `readonly context: HarnessContext` (`delivery: "inline"` or `"deferred"`, `cliCmd`, `cliOnPath`, `skillName`, `nativeRuleDirs`, `nativeRulesOnShellView`, `searchNamesOnly`, `budget` below the harness's cap on hook text).
   - Implement `handle(event, input)` translating harness payloads to `this.engine.onSessionStart / onPostRead / onPreEdit / onPreShell / onShellDenied / onShellCall / onPreInvocation / onStop` (with `onStop`'s `alreadyContinuing`, `handover`, `idle`, `stopTurnKey` and `runningTasks` mapped from what the harness reports), ending the `switch` with `default: return this.noop(event)` so events only other harnesses send need no case. Pass every base directory the harness gives as `cwd` (the engine never reads its own process's cwd; left out, a relative path names nothing). Translation only: the engine holds every policy.
   - A harness-specific event (one no other harness sends) is added to `HookEvent` (`src/hooks/briefing.ts`) and `HOOK_EVENTS` (`src/hooks/adapters/index.ts`) and handled only in its own adapter; the other adapters answer it through their `default` no-op, and `chochin help` lists it from `HOOK_EVENTS`.
   - Implement `noop(event)` returning the exact harness-valid no-op stdout string (empty string or valid JSON). **Fail-open contract:** `BaseHarnessAdapter.runFromStdin()` wraps `beforeStdin()`, stdin JSON parsing, and `handle()` in `try/catch`, always exiting `0` and writing `noop(event)` on any error.
2. **Register the adapter** in `src/hooks/adapters/index.ts`:
   - Add its factory to `ADAPTER_REGISTRY` (`HarnessName` and `HARNESS_NAMES` derive from it), and re-export the adapter class.
3. **Manifests** (no `USAGE` edit: `chochin help` renders the harness list from `HARNESS_NAMES` and the default from `DEFAULT_HARNESS`):
   - Add the harness's plugin manifest / hook wiring under `plugins/chochin/` (and add version parity check in `scripts/build.ts` if adding a manifest with `version`).
4. **Rebuild & test**:
   - Add unit tests in `test/unit/hooks.test.ts` and subprocess fail-open tests in `test/functional/hooks.test.ts`.
   - Run `npm run typecheck && npm test` (which builds and commits `plugins/chochin/lib/chochin.mjs`).

### 2. Adding a New `BriefingSource`

`PendingItem` (`{ sourceId, keys, marks?, data }`) is open and source-owned — no edits to `src/hooks/state.ts` or `src/hooks/briefing.ts` are required:

1. **Implement `BriefingSource`** in `src/hooks/sources/<name>.ts`:
   - Export a class implementing `BriefingSource` (`id`, `appliesOn: ["read"]` or `["read", "edit"]`, `collect(input): BriefingContribution`, `render(items, ctx, opts): string | null`, and `compact(item)` if one item can pass the whole budget on its own).
   - Emit `PendingItem`s with `sourceId: this.id`, repo-scoped `keys` prefixed via `seen(input.root, ...)` (skipping any item whose keys appear in `input.shown`), and your source-specific `data` object. Text to tell once per agent rather than with every item goes under a key in the item's `marks`; `render` leaves it out when `opts.shown` already holds that key.
   - `renderBriefing` automatically filters `items` to `item.sourceId === source.id` before calling `render()`, preventing collisions with other sources.
   - Keep `collect()` purely read-only and exception-safe (it runs outside the session lock).
2. **Register in `HookEngine`** in `src/hooks/engine.ts`:
   - Add `new YourBriefingSource()` to the `sources` array inside `createDefaultHookEngine()`.
3. **Test & build**:
   - Add unit tests in `test/unit/hooks.test.ts` covering both inline and deferred delivery + deduplication, then run `npm test`.

### 3. Adding a New `StopCheck`

1. **Implement `StopCheck`** in `src/hooks/checks/<name>.ts`:
   - Implement `readonly id = "<id>"` and `prepare({ root, where, flagged, ctx }): PreparedStopCheck | null`.
   - Run all slow git/filesystem/analysis work inside `prepare()` (**outside** the session lock), returning `null` if there is nothing to report.
   - For checks that should block **every turn until fixed** (like `LintStopCheck`), return `flagKeys: []` and format all findings unconditionally.
   - For checks that should flag each finding **at most once per session** (like `LongCommentStopCheck`), filter candidates against `flagged`, return their `seen(root, ...)` keys in `flagKeys`, and inside `format(claimedKeys)` emit only candidates whose key is in `claimedKeys` (claimed atomically under the session lock).
2. **Register in `HookEngine`** in `src/hooks/engine.ts`:
   - Add `new YourStopCheck()` to the `stopChecks` array inside `createDefaultHookEngine()`.
3. **Test & build**:
   - Add unit tests in `test/unit/hooks.test.ts` (including multi-repo `where` formatting and once-per-session claiming if using `flagKeys`), then run `npm test`.

### 4. Adding a New CLI Command

1. **Register the command** in `src/cli/commands.ts`:
   - Use `standaloneCommand(options, handler)` inside `STANDALONE_COMMANDS` if the command works outside an opted-in repo (e.g., `init`, `repos`).
   - Use `repoCommand(options, handler, locatePositionals?)` inside `REPO_COMMANDS` if it requires `.chochin.yaml` at the git root. Supply the optional `locatePositionals` predicate if positional file arguments should determine the target repo (like `for` and `comments`).
   - Throw `CliError(msg, 2)` for invalid flags/arity (prints `USAGE`) and `CliError(msg, 1)` for domain/runtime failures.
   - If adding a subcommand group like `tags <sub>`, normalize the two-word key in `src/cli/index.ts`.
2. **Document & wire shell awareness**:
   - Add the command to `USAGE` in `src/core/usage.ts` (and `READ_COMMANDS` if it should appear in `SessionStart` orientation).
   - If the command accepts ADR slugs and running it means the agent has seen those records, add it to `SLUG_SUBCOMMANDS` (and any new value-taking flags to `VALUE_FLAGS`) in `src/hooks/shell.ts`.
3. **Test & build**:
   - Add unit tests in `test/unit/cli.test.ts` (using `repo().cli(...)`) and functional tests in `test/functional/cli.test.ts` if needed, then run `npm run typecheck && npm test`.

---

## 6. Test Architecture & CI Matrix

### Two-Tier Vitest Suite

Shared helpers live in `test/fixture.ts`:
- `makeRepo()` creates an isolated temporary git repository (`main` branch, committed `.chochin.yaml` with `comments.rule: RULES.md`, `docs/chochin/tags.yaml`, `src/service.cs`, `.gitignore`, isolated git author/config env) with fluent `.write()`, `.commit()`, `.cli()`, and `.cleanup()` methods.
- `record()` generates valid or intentionally malformed ADR fixtures.
- `runBundle(args, opts)` spawns `node plugins/chochin/lib/chochin.mjs ...` via `spawnSync`.

| Tier | Location | Command | Execution Mode | Scope |
|---|---|---|---|---|
| **Unit** | `test/unit/*.test.ts` (one suite per area: CLI and records, vocabulary, comments, config, hooks and adapters, briefing budget and order, shell reads and writes, Grep, PowerShell, held and background shell calls, git calls, state locking) | `npm run test:unit` | Fast in-process Vitest directly importing `src/**/*.ts` | Domain logic, YAML/frontmatter parsing, stemming/search, marker/comment scanners, `HookEngine` + adapters + locking + multi-subagent isolation, CLI handlers. |
| **Functional** | `test/functional/*.test.ts` (end to end through the bundle: CLI, hooks, briefing budget and order, shell writes) | `npm run test:functional` (runs `npm run build` first) | Black-box subprocess execution against the committed `plugins/chochin/lib/chochin.mjs` bundle with `CHOCHIN_STATE_DIR` pointed at temp directories | End-to-end bundle execution, exit codes, `CLAUDE_ENV_FILE` sourcing, Claude & `agy` hook JSON I/O, malformed stdin fail-open, and session lock-timeout fail-open. |

Running `npm test` builds the bundle (`npm run build`) and runs both `test/unit/` and `test/functional/`.

### CI Pipeline (`.github/workflows/ci.yml`)

Every push to `main` and every pull request runs three jobs:

| CI Job | Node Version | Steps & Guarantees |
|---|---|---|
| **`test`** | Node 20 on ubuntu, macOS and Windows (matrix) | `npm ci` → `npm run typecheck` (`tsc --noEmit`, strict TypeScript) → `npm test` (build + all unit & functional suites). |
| **`bundle-node18`** | Node 18 on ubuntu, macOS and Windows (matrix) | Smoke-tests the committed `plugins/chochin/lib/chochin.mjs` directly on the minimum supported runtime (`help`, `lint`, `search`, Claude `session-start`/`post-read`, `agy` `session-start`) without `npm ci`. |
| **`bundle`** | Node 20 on ubuntu | `npm ci` → `npm run build` → `git diff --exit-code -- plugins/chochin/lib/chochin.mjs` (fails if source changed without rebuilding and committing the bundle) → `node plugins/chochin/lib/chochin.mjs lint` on pushes, `lint --base origin/<base branch>` on pull requests (checkout with `fetch-depth: 0`; also flags deleted or renamed slugs and changed Decisions). |
