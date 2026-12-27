# Records: statuses, rules and format

Each `<slug>.md` in the records folder (`records:` in `.chochin.yaml`, `docs/chochin/adr` by default; tag vocabulary in `tags:`, `docs/chochin/tags.yaml` by default) records one
settled decision, or one open question, with why it was made and where it lives in the code. There is no
index: `chochin list` is the index.

## Statuses

| Status | Meaning |
|---|---|
| `accepted` | In effect. |
| `undecided` | An open question: the problem, the options and what the code does meanwhile. It's resolved in place, same file and slug, with `chochin resolve <slug>` in the change that decides it. |
| `superseded` | Replaced; `superseded-by` names the replacement. |
| `deprecated` | Withdrawn with no replacement, because what it governed is gone (or the question became moot). |

**Proposed is the open pull request.** A new record is written as `accepted` in its pull request; merging it
accepts the record.

## Rules

- **The slug is the identity and never changes.** Fix wording in the `# Title`, never the filename. A
  record is never deleted: supersede or deprecate it.
- **Supersede, don't rewrite.** `Context`, `Decision` and `Why` of an accepted record don't change. A change
  is a new record that supersedes the old one and restates whatever still holds, so one accepted record is
  always the whole truth. Only the status fields and the code pointers (`scope`, `exemplars`) are edited in
  place, because the pointers follow refactors.
- **Frontmatter goes through the tool.** Only the prose sections are written by hand.

## Format

```markdown
---
status: accepted          # accepted | undecided | superseded | deprecated
date: 2026-10-01          # the day the record was written
tags: [api-design, auth]  # 1–3, from tags.yaml
scope:                    # path globs over repo files; required unless undecided
  - src/api/orders/**
exemplars:                # 0–3 pieces of canonical code to copy, not an inventory
  - {path: src/api/orders/handler.ts, symbol: cancelOrder}
supersedes: []
superseded-by: null
---

# One-line title

## Context
## Decision
## Why
## Consequences
## Reuse
```

An undecided record has `Context`, `Options` and `Current state` instead. Hook briefings print `Decision`
(`Context`, when undecided), cut at 1,200 characters; `list`, `search` and `for` print its first sentence
(never ending inside a code span, cut at 300 characters). In code, a
one-line `ADR <slug>: <why>` comment marks a place that enforces a record (`marker:` in `.chochin.yaml` can
change the word).

## Tags

A tag names a **concern that cuts across directories**: `auth`, `persistence`, `billing`. A directory is
`scope`'s job, a technology is `search`'s job, and a ticket is never a tag. Each tag in `tags.yaml`
(`docs/chochin/tags.yaml` by default) has `covers` (what it's about) and `keywords` (the words someone would search with); a search
word that is a keyword finds every record with that tag. The keywords grow from searches that missed. Broad records (more tracked files than `briefing.broad-files`) are briefed
after a read by default (`briefing.broad-on-read: all`, ordered after narrower records); under `keywords`, they brief on
read only when the file mentions one of their tags' keywords, matched the way `search` matches them (plurals, and parts
of `camelCase` or `snake_case` names); under `skip`, they wait for the edit pause.
