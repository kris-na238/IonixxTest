# Answers

## What was your approach (thought process) to tackling this project?

I treated the three functional requirements as three separate concerns wired together
behind one API surface:

1. **Order splitting** — a pure function that takes a validated `(orderType, amount,
   portfolio)` and returns a per-stock breakdown. Kept it side-effect free so it's easy
   to unit test in isolation from HTTP and storage concerns.
2. **Market scheduling** — a second pure function that takes "now" and returns "when to
   execute," independent of the order splitting logic. Taking `now` as a parameter
   (rather than reading `Date.now()` internally) made it trivial to test Monday/Friday/
   weekend edge cases deterministically.
3. **Order history** — a minimal in-memory store, since persistence was explicitly out
   of scope ("data should not survive application restart").

Above those three, a thin Express layer: Zod schemas validate input at the boundary,
controllers stay dumb (parse → call service → serialize), and a small error-handling
middleware maps typed errors to HTTP status codes consistently.

I used `decimal.js` for all money/share math instead of native floating point — splitting
percentages of a dollar amount and dividing by price is exactly the kind of calculation
where `0.1 + 0.2 !== 0.3` bugs show up, and it's not worth the risk in a financial
context even for a POC.

## What assumptions did you make?

- **Portfolio weights are expressed as fractions (0–1) and must sum to 1** (within a
  small floating-point tolerance). The prompt's example uses percentages (60%/40%); I
  chose fractions in the wire format since it removes a normalization step, but this is
  a defensible place to disagree and would confirm with the partner in a real
  integration.
- **Rounding direction for share quantities is "round down" (truncate).** Rounding a
  quantity up (or to nearest) can make `quantity * price` exceed the dollar amount that
  was allocated to that stock — i.e., placing an order the caller didn't fund. Truncating
  guarantees we never over-spend; the cost is a small amount of "uninvested" cash on any
  order that doesn't divide evenly, which a real system would either surface back to the
  caller or roll into a cash sweep.
- **Dollar amounts round to the nearest cent, with the last allocation absorbing any
  remainder**, so the sum of per-stock `amount`s always equals the input `amount`
  exactly. Splitting $100 three ways at 33.33/33.33/33.33 would otherwise lose a cent.
- **Market hours are 9:30 AM–4:00 PM in `America/New_York`, Monday–Friday**, matching
  the real NYSE/NASDAQ session, since the prompt only specified the days and not the
  hours. Both are configurable via env vars.
- **`executeAt` is "now" when the market is open, or the next session open otherwise** —
  no attempt to model order queuing, partial fills, or multi-day GTC behavior, since none
  of that was in scope for a POC.
- **The per-stock `price` override applies per line item**, not as an all-or-nothing
  flag for the whole request — a partner could pass a live price for one stock and let
  the fixed $100 apply to another.
- **"Historic orders" means a `GET` list endpoint** with basic filters (symbol,
  orderType, date range) rather than a full audit/query language, since no shape was
  specified.
- Duplicate symbols within one portfolio are rejected as a malformed request, rather
  than silently merged.

## What challenges did you face when creating your solution?

- **Floating-point-safe percentage splitting.** Naively multiplying `amount * weight`
  per stock and rounding each independently can produce a total that's off by a cent
  from the requested amount once you have 3+ line items. I solved this with a
  "remainder absorbed by the last allocation" strategy backed by `decimal.js`, and wrote
  a dedicated test for a 3-way 1/3-1/3-1/3 split to pin the behavior down.
- **Express 5 + Zod query validation.** Express 5 makes `req.query` a getter without a
  setter, so the common pattern of validating and reassigning `req.query = parsed` throws
  at runtime. I routed validated query params through `res.locals.query` instead, which
  sidesteps the issue without weakening validation.
- **Timezone-correct market-hours logic without flaky tests.** Testing "is the market
  open" against wall-clock time is inherently non-deterministic. I made both the
  schedule function and its tests take an explicit `now`, constructed via `luxon` in the
  exchange's timezone, so DST transitions and the test machine's local timezone can't
  make the suite flaky.
- **Dependency drift.** `npm install` initially picked up TypeScript 7 and Zod 4, both
  released after `ts-jest`'s published peer-dependency range settled — pinned TypeScript
  to a 5.x line for compatibility and confirmed Zod 4's API surface (schema `.refine`,
  `error.issues`) still matched what the code needed.

## If you were to migrate this to a fully functional production environment, what changes and controls would you put in place?

**Persistence & consistency**
- Replace the in-memory `Map` with a real datastore (Postgres for orders/audit trail;
  something like Redis only as a cache in front of it). Wrap order creation in a
  transaction so a partially-written multi-stock order can't be observed.
- Add idempotency keys on `POST /orders` so retried requests (client timeout + retry)
  don't double-place an order.

**Security**
- AuthN/AuthZ: this POC has no auth at all. Production needs API keys or OAuth2
  client-credentials per partner, scoped so a partner can only see their own orders.
- Rate limiting per partner/API key to prevent abuse and accidental floods.
- Input hardening beyond schema validation: cap portfolio size, cap `amount` to a sane
  ceiling, reject unknown/malformed symbols against a real security-master list instead
  of accepting any string.
- Move `helmet`, CORS allow-listing, and TLS termination from "default config" to
  explicitly reviewed policy; today CORS is wide open (`cors()` with no options), which
  is fine for a local POC and wrong for production.
- Secrets (DB credentials, upstream broker/market-data API keys) via a secrets manager,
  not `.env` files.
- Structured audit logging of every order mutation (who, when, what), separate from the
  request-timing console logs used here.

**Correctness at scale**
- Real market data integration for prices instead of a fixed $100 default, with
  staleness checks (reject/flag if the quoted price is older than N seconds).
- Idempotent, queue-backed execution instead of "return `executeAt` and hope something
  executes it" — a scheduler/worker that actually places the order at that time, with
  retry and dead-letter handling.
- Decimal precision as data, not just config: `QUANTITY_DECIMAL_PLACES` should likely be
  a property of the *account* or *instrument* (fractional-share support varies by
  broker/security), not a single global.

**Operability**
- Replace `console.log` response-time instrumentation with structured metrics (e.g.
  Prometheus histogram of request duration by route/status) and distributed tracing,
  since the console-log requirement here was explicitly a POC-scale convenience.
- Health checks split into liveness vs. readiness (readiness should reflect DB/upstream
  connectivity, not just "the process is up").
- API versioning discipline (already started with `/api/v1`) and a documented
  deprecation policy as the contract evolves.

## If you've used LLMs to solve the challenge, describe how and where, and how it helped.

I used Claude Code as a pair-programmer for the full build, with me directing the
design decisions and reviewing every file it produced:

- **Requirements extraction**: I had it read the assignment PDF directly and summarize
  the functional/technical requirements and submission checklist, which caught details
  like "response times must be visible in the console in milliseconds" and "decimal
  places must be configurable" that are easy to skim past.
- **Scaffolding**: it generated the initial project layout (`package.json`,
  `tsconfig.json`, `jest.config.js`, dependency choices) so I could focus on the business
  logic rather than boilerplate. I reviewed the dependency list afterward and had it
  remove two packages (`uuid`, `morgan`) it had installed "just in case" but never
  actually used — `crypto.randomUUID()` and a custom logging middleware covered both
  needs without the extra dependencies.
- **Implementation**: I specified the design (pure `splitOrder`/`getExecutionTime`
  functions, Zod-at-the-boundary validation, `decimal.js` for money math, the
  "last-allocation absorbs the rounding remainder" strategy) and it wrote the TypeScript
  implementing that design across services, controllers, and middleware.
- **Test generation**: it wrote the Jest/Supertest suite (26 tests, 95%+ line coverage)
  covering the PDF's own example, price-override behavior, rounding-truncation behavior,
  weekday/weekend market-schedule edge cases, and API-level validation errors. I reviewed
  each test for correctness against the actual requirement rather than just accepting
  green output — e.g. I checked the 3-way-split assertion (`33.33/33.33/33.34`) by hand
  to confirm the remainder logic was right, not just that the test passed.
- **Debugging**: it caught and fixed a real Express 5 breaking change during
  development — `req.query` no longer accepts reassignment — that would otherwise have
  surfaced as a confusing runtime error.

Everything the LLM produced was compiled, run against real `curl` requests, and covered
by tests I read line-by-line before accepting; I can walk through and justify any part
of the implementation.
