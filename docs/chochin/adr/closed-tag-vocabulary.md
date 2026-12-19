---
status: accepted
date: 2026-11-29
tags: [records]
scope:
  - src/vocab/**
  - src/records/search.ts
exemplars:
  - {path: src/vocab/stem.ts, symbol: buildStemSet}
  - {path: src/vocab/vocabulary.ts, symbol: Vocabulary}
  - {path: src/records/search.ts, symbol: search}
supersedes: []
superseded-by: null
---

# A closed tag vocabulary and shared stemming power deterministic offline search

## Context

Agents need to find existing architectural mechanisms (`chochin search <what it does>`) even when they phrase a query differently from an ADR's prose (`idp` vs `auth`, `retries` vs `retry`). Uncontrolled freeform tags fragment rapidly, while embeddings add install weight and latency.

## Decision

Every record carries 1–3 tags from `tags.yaml` (each declaring `covers` and `keywords`), and both `search` and `tags suggest` share whole-word stemmed matching (`buildStemSet`, `wordForms`, `matchesTerm`) with stopword/punctuation filtering and `## Reuse` boosted alongside `## Decision` and `## Context`.

## Why

- Tag keywords provide a deterministic, offline synonym bridge with zero external dependencies or model calls.
- Sharing stemming across `search` and `Vocabulary.suggest` eliminates mismatches where inflected prose (`retries`, `batched`) matched search but failed tag suggestion.
- Whole-word stemming with camelCase splitting prevents false substring hits (`log` matching `dialog`) while finding mechanisms named in `## Reuse` (like `withSession`).
- Warning rather than refusing on `chochin set --tags` when prose lacks a tag's current keywords avoids blocking valid tagging while still prompting vocabulary growth.
- Rejected: freeform tags or vector embeddings — freeform tags drift quickly, and embeddings violate zero-install Node 18+ portability.

## Consequences

- `chochin lint` enforces closed vocabulary membership, lowercase non-generic keywords, and warns on unused tags.
- `Vocabulary` sorts keywords one per line on save so parallel keyword additions merge cleanly in git.
- `chochin search` scores each query word's field points (+3 slug/title, +2 `## Decision`/`## Context`/`## Reuse` or failing that an own tag's keyword, +1 elsewhere) times its rarity, `ln(1 + N / df)` over the records searched, and sums them; ties go to the newest. The tag route bridges phrasing, the rarity weight decides which matched words count: in "colour pair open close menu" a record with the two rare words (`colour`, `menu`) outranks one with three words many records say (`pair`, `open`, `close`), and a word every record says weighs least (ln 2). The `1 +` keeps that word above 0, so its points still rank the records it matches and a one-record repo's `chochin new` still names an exact duplicate.
- `chochin search` prints the 10 best matches, then `… and N more: chochin search <text> --all`; `--all` prints every match, one word or several. A record matching only words every record says still lists, ranked by its points at the least weight. Ranking depends on the records searched: the same record can move as records are added or a `--status`/`--tag` filter changes N and df.
- `chochin new` names at most 5 records scoring at least a third of what a record with every slug word in every field would; a slug whose words all appear in every record is judged by its points alone, so a one-record repo names its record when the slug repeats it.

## Reuse

Use `wordForms`, `tokenizeQuery`, `buildStemSet`, and `matchesTerm` from `src/vocab/stem.ts`, `Vocabulary` (`Vocabulary.load`, `suggest`) from `src/vocab/vocabulary.ts`, and `search` (its `score` and `share`) from `src/records/search.ts`.
