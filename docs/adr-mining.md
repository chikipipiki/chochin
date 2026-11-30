# Retrospective ADR Mining

Most teams adopt Chochin in an existing codebase with years of unwritten conventions, subtle security invariants, and implicit layering rules. **Retrospective ADR mining** bootstraps a clean, path-scoped `docs/chochin/adr/` corpus from an existing repository without reading the whole codebase or burning a huge LLM token budget.

This guide documents the 4-stage pipeline validated while mining 24 ADRs from `honojs/hono` (`v4.13.23`, 190 source files / ~27k LOC), and captures design notes for turning this workflow into a built-in Chochin feature (`/chochin:mine` + `chochin survey`).

---

## The 4-Stage Pipeline

```mermaid
flowchart LR
  S1["1. Zero-LLM Repo Survey"] --> S2["2. Targeted Exemplar Spot-Read"]
  S2 --> S3["3. Scoped ADR & Tag Drafting"]
  S3 --> S4["4. Deterministic Verification (chochin lint)"]
```

### Stage 1 — Zero-LLM Structural Survey

Run a fast local static scan before invoking any LLM reasoning (reference implementation: [`benchmarks/scripts/mine-survey.ts`](../benchmarks/scripts/mine-survey.ts)):

```sh
npx tsx benchmarks/scripts/mine-survey.ts /path/to/repo [--src src] [--commits 200]
```

It produces a ~150-line digest in under 1 second containing:

1. **Domain map:** top-level directories under `src/`, source/test file counts, LOC, and subdomains.
2. **Cross-domain import matrix:** source-only relative import edges (`fromDomain -> toDomain`) and intra-domain cross-subdomain edge counts.
   - *Why it works:* A `0` in the matrix immediately reveals real architectural boundaries (e.g., in Hono, `0` cross-subdomain edges in `adapter/` and `middleware/`, and `utils/` never importing upward).
3. **API & runtime signal matrix:** file counts per domain for architectural telltales (`node:*`, `process.env`, `crypto.subtle`, `timingSafeEqual`, `HTTPException`, `Vary`, `ReadableStream`, etc.).
4. **Git history hotspots:** top-churn source files and recent `fix(...)` / security / breaking commits over the last $N$ commits.
   - *Why it works:* Bug-fix commits are crystallized architectural invariants (e.g., Hono's `fix(utils/body): skip keys with constructor.prototype`, `fix(sse): reject line breaks in retry`, `fix(client): do not change the host with a path param`).
5. **Exemplar candidates:** 3–4 compact, non-test, non-barrel source files (30–260 LOC) per domain, ranked by churn.

> **Lesson learned:** Strip `/* ... */` and `// ...` comments before matching `import`/`export` statements — JSDoc code examples otherwise pollute external-dependency counts.

### Stage 2 — Targeted Exemplar Spot-Reading

Instead of fanning out subagents across the repository, read only **1–2 compact exemplar files per domain** (~10–15 files total for a 200-file repo) to verify:

- Exact exported symbol names (for `exemplars: [{path, symbol}]`).
- How invariants are actually implemented (e.g., `Object.create(null)` + `Object.hasOwn`, `c.header('Vary', ..., { append: true })`, `res.clone()` + `res.body?.cancel()`).
- Where older files in a folder diverge from the current preferred pattern (great candidates for explicit migration ADRs).

### Stage 3 — Scoped ADR & Vocabulary Drafting

Draft the closed vocabulary (`docs/chochin/tags.yaml`) and ~2–4 crisp ADRs per domain:

- **One decision per file, permanent lowercase slug:** name by architectural invariant (`auth-middlewares-use-timing-safe-equal`), not ticket/PR number.
- **Tight `scope` globs:** prefer narrow domain globs (`src/middleware/**`, `src/router/**`, `src/client/**`) over repo-wide `src/**` so only genuinely universal rules fire everywhere. Aim for **~15–25% of ADRs matching any single multi-layer task**.
- **Concrete, testable `## Decision` statements:** state exact APIs, error classes, and forbidden patterns so an agent (and a deterministic test/diff check) can tell unambiguously whether a change complies.
- **Verified `exemplars`:** cite 1–2 real `{path, symbol}` pointers per ADR so `chochin lint` can guard against drift.

### Stage 4 — Deterministic Verification (`chochin lint`)

Run `chochin lint` immediately against the target repo:

```sh
chochin -C /path/to/repo lint
```

This deterministically verifies every mined ADR's:
- YAML frontmatter schema and status
- Tag membership and keyword rules in `docs/chochin/tags.yaml` (all keywords must be lowercase strings; quote numeric strings or prefer prose tokens)
- Valid `scope` globs
- Real `exemplars` paths **and** real symbol matches in those files

Target **`0 error(s), 0 warning(s)`** before committing or handing off to human reviewers.

---

## Observed Cost Profile (`honojs/hono` Run)

| Metric | Value |
|---|---|
| Target repo size | 190 source files (~27k LOC), 125 test files, 8 major domains |
| Survey runtime | < 1s (zero LLM tokens) |
| Source files actually read | 15 targeted exemplars (~2,000 LOC, < 8% of repo) |
| Output corpus | 24 path-scoped ADRs + 10-tag `tags.yaml` |
| Monolithic equivalent size | 40.6 KB (~10,156 tokens if dumped into root `AGENTS.md`) |
| `chochin lint` verification | `24 record(s): 0 error(s), 0 warning(s)` |

---

## Blueprint for Future Built-In Feature (`chochin survey` + `/chochin:mine`)

Turning this manual workflow into a first-class Chochin feature splits cleanly along the same deterministic-vs-LLM boundary Chochin already uses:

1. **Deterministic CLI command (`chochin survey`):**
   - Runs zero-LLM static analysis inside the existing single-file bundle: domain tree, cross-domain import graph (language-pluggable starting with TS/JS, Go, Python), git-log security/fix commit mining, and exemplar candidate selection.
   - Emits compact JSON or Markdown directly to stdout.
2. **Interactive plugin skill (`/chochin:mine`):**
   - Runs `chochin survey`, proposes candidate ADRs grouped by domain to the user for quick keep/drop/edit triage (avoiding over-generation), spot-reads only the chosen exemplars, writes records via `chochin new` / `chochin set` / `chochin tags add`, and finishes with `chochin lint`.
3. **Incremental refresh mode (later):**
   - Given a commit range (`--since <sha>`), surfaces new boundary crossings or recurring fix patterns not yet covered by existing ADRs.
