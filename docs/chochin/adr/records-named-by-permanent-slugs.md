---
status: accepted
date: 2026-11-29
tags: [records]
scope:
  - src/core/config.ts
  - src/records/record.ts
  - src/records/repository.ts
  - src/records/lint.ts
exemplars:
  - {path: src/core/config.ts, symbol: DEFAULT_RECORDS}
  - {path: src/vocab/stem.ts, symbol: SLUG_RE}
  - {path: src/records/lint.ts, symbol: lintAgainstBase}
supersedes: []
superseded-by: null
---

# Records live under docs/chochin/adr with immutable slug filenames and a sibling tags file

## Context

In-code markers, `supersedes` links, and hook briefings reference records by filename slug across long-lived branches. Meanwhile, placing Chochin files inside a repo's existing `docs/adr/` risks mixing Chochin metadata with pre-existing human docs.

## Decision

By default, records live under `docs/chochin/adr/<slug>.md` with a sibling `docs/chochin/tags.yaml` (both overridable in `.chochin.yaml`), and each record's filename is a permanent lowercase hyphenated slug rather than an auto-generated sequence number.

## Why

- Permanent slugs keep code markers, links, and briefings valid across rewording (wording changes go in `# Title`) without merge-conflict collisions on sequential numbers.
- Keeping Chochin files under `docs/chochin/` isolates plugin state cleanly from unrelated repository docs, while allowing custom `records:` and `tags:` paths when needed.
- Rejected: auto-numbered filenames (`0001-...`) — parallel branches claim the same number and leave duplicate prefixes in markers forever.
- Rejected: maintaining a central index file — creates constant merge conflicts across PRs; `chochin list` serves as the index.

## Consequences

- `chochin lint --base <ref>` flags deleted or renamed slugs; changing a settled decision means superseding it.
- Because `tags.yaml` sits outside `docs/chochin/adr/`, `isScanned` in `src/scan/markers.ts` explicitly excludes `tagsFile(root)` alongside `recordDir(root)`.

## Reuse

Use `DEFAULT_RECORDS`, `DEFAULT_TAGS`, `recordDir()`, and `tagsFile()` in `src/core/config.ts`, `AdrRecord` in `src/records/record.ts`, `RecordRepository` in `src/records/repository.ts`, and validate slugs with `SLUG_RE` in `src/vocab/stem.ts`. Do not add auto-numbering or a slug rename command.
