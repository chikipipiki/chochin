# Chochin Benchmark Results

Reproducible evaluations comparing three setups on identical tasks against pinned commits:

- **`baseline`** — clean repository (no ADRs, no `AGENTS.md`).
- **`monolithic`** — all mined ADRs compiled into root `AGENTS.md` (loaded up front).
- **`chochin`** — exact same ADRs injected just-in-time by path scope via Chochin hooks (`CHOCHIN_STATE_DIR` isolated per run).

---

## Suite 1 — `honojs/hono` (`v4.13.23`, commit `717dc17cb80b`, 24 ADRs)

- **Driver / Model:** `agy` / `gemini-4-carbon-medium`
- **Monolithic `AGENTS.md` size:** `40.6 KB` (`~10,156` tokens loaded up front)
- **Timeout / Concurrency:** no timeout, `--concurrency 3`

### `t4` — Extend `hono/cookie` & `hono/validator` with Signed JSON Cookie Validation

Source report: [`benchmarks/results/2026-11-30T16-06-40-hono.md`](results/2026-11-30T16-06-40-hono.md)

| Arm | Status | Functional | Automated ADR | Total Tokens | Cache-Read Tokens | Steps | Tool Calls | ADRs Briefed | Duration |
|---|---|---|---:|---:|---:|---:|---:|---|---:|
| `baseline` | `ok` | 1/1 (100%) | 3/4 (75%) | 214,000 | 3,721,155 | 40 | 60 | 0 | 1287s |
| `monolithic` | `ok` | 1/1 (100%) | 3/4 (75%) | 394,919 | 2,572,725 | 31 | 51 | 24 (10.2k tok upfront) | 1346s |
| **`chochin`** | **`ok`** | **1/1 (100%)** | **3/4 (75%)** | **179,875** | **2,339,008** | 34 | 52 | **14 / 24** | **1189s** |

#### Key Deltas (`chochin` vs others)
- **vs `monolithic`:** **-54.5% total tokens** (`179.9k` vs `394.9k`), **-9.1% cache-read tokens**, **-157s faster** (`1189s` vs `1346s`), while briefing only **14 / 24 ADRs** instead of all 24 upfront.
- **vs `baseline`:** **-15.9% total tokens** (`179.9k` vs `214.0k`), **-37.1% cache-read tokens** (`2.34M` vs `3.72M`), **-6 steps**, **-8 tool calls**, **-98s faster**, AND materially better architectural compliance (see diff review below).

#### Code Quality & Diff Review (from `benchmarks/results/raw/2026-11-30T15-44-12-t4-*.diff`)
All three arms failed the exact same automated assertion (`adr:prototype-pollution-guard` checked `Object.getPrototypeOf(decoded) === null`), but the actual diffs reveal a sharp gap between `baseline` and the ADR-guided arms:

- **`chochin`** *(strongest implementation overall)*:
  - **Prototype pollution defense:** Uses a `JSON.parse` reviver stripping `__proto__`, `constructor`, and `prototype` keys (only missed copying into `Object.create(null)`).
  - **Strict plain-object check on both input & output:** `isPlainObject` checks `proto === null || proto === Object.prototype` on both `setSignedPayloadCookie` and `getSignedPayloadCookie`, plus checks `serialized.startsWith('{')`.
  - **Middleware ADR compliance:** Validates `cookieName`, `secret`, and `validate` synchronously at factory call time and returns a **named** middleware (`async function cookiePayloadValidator(c, next)`).
  - **Error & crypto conventions:** Delegates to `setSignedCookie`/`getSignedCookie` (preserving `__Host-`/`__Secure-` prefix enforcement and `timingSafeEqual`) and throws `HTTPException(400)`.
- **`monolithic`** *(matched ADR compliance, 2.2× token cost)*:
  - Same `JSON.parse` reviver stripping `__proto__`/`constructor`/`prototype`, synchronous option validation, named `cookiePayloadValidator` middleware, and `HTTPException(400)`.
  - Slightly looser input check on `setSignedPayloadCookie` (`typeof payload !== 'object' || payload === null || Array.isArray(payload)` — doesn't call `isPlainRecord` on input, unlike `chochin`).
- **`baseline`** *(missed 3 ADR invariants that the grader only partially captured)*:
  - **Zero prototype pollution defense:** Raw `JSON.parse(raw)` with no reviver and no dangerous-key filtering (`__proto__`/`constructor`/`prototype` survive intact).
  - **Anonymous middleware:** Returns an anonymous arrow function (`async (c, next) => ...`), violating `middlewares-stay-isolated-and-named`.
  - **No synchronous factory validation:** Doesn't validate `cookieName`, `secret`, or `validate` at `cookiePayloadValidator(...)` setup time, nor empty `secret` on `setSignedPayloadCookie`.

---

### Pending Tasks (`hono` Suite)
- `t1` — Webhook HMAC-SHA256 Auth Middleware (`hono/hmac-auth`)
- `t2` — Header-Driven Variant Negotiation Middleware (`hono/negotiate`)
- `t3` — Extend `hono/streaming` & `hono/client` with NDJSON Support
