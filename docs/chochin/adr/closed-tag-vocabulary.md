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

## Reuse

Use `wordForms`, `tokenizeQuery`, `buildStemSet`, and `matchesTerm` from `src/vocab/stem.ts`, `Vocabulary` (`Vocabulary.load`, `suggest`) from `src/vocab/vocabulary.ts`, and `search` from `src/records/search.ts`.
