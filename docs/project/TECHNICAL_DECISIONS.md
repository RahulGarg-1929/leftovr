# Leftovr — Technical Decisions and Rationale

> Record verified decisions here. Suggested future changes must be placed in the proposal section, not silently presented as implemented decisions.

## Decision log

### TD-001 — Use Next.js Server Actions with PostgreSQL instead of a separate Strapi backend

**Status:** Implemented (documented in case study; current application structure is consistent with it).  
**Context:** The original Strapi Cloud trial ended and the hosted backend was no longer available.  
**Decision:** Move application data to Neon PostgreSQL, use Drizzle ORM, and access the database from Next.js server-side code/Server Actions.  
**Rationale:** Fewer separately hosted services, direct server-side access, versioned migrations, and no dependency on the expired Strapi deployment.  
**Trade-offs:** Application server code now owns data access and business logic; authorization and query scoping must be consistently enforced.  
**Key files:** `frontend/actions/`, `frontend/lib/db/schema.js`, `frontend/drizzle/`, `frontend/scripts/migrate.mjs`.

### TD-002 — Keep usage metering in PostgreSQL, not Arcjet rate limiting

**Status:** Implemented.  
**Context:** The case study describes Arcjet's remote rate limiter failing open after the account's remote quota was exhausted, allowing requests through.  
**Decision:** Persist usage events in PostgreSQL and enforce limits inside a transaction.  
**Rationale:** Plan quotas are business-critical and should not depend on an external rate-limit decision that can fail open.  
**Concurrency control:** A per-user/per-limit PostgreSQL transaction advisory lock serializes the check-and-insert operation.  
**Trade-offs:** Adds database reads/writes and transaction contention for concurrent requests by the same user, but gives the app control over quota correctness.  
**Key file:** `frontend/lib/usage.js`.

### TD-003 — Share pantry suggestions and generated recipes under one AI recipe quota

**Status:** Implemented.  
**Decision:** `pantry_suggestions` and `recipe_generation` map to the `ai_recipes` limit bucket.  
**Rationale:** Both consume AI recipe-generation capacity and should count against the same Free-plan allowance.  
**Current source limits:** Free scans 10/30 days; Free AI recipes 5/30 days; Pro has a 1,000/day internal cap, represented as unlimited in the UI.  
**Key file:** `frontend/lib/usage.js`.

### TD-004 — Refund metered usage when the AI operation fails

**Status:** Implemented in the usage helper and recipe actions reviewed.  
**Decision:** A usage event is deleted when the associated metered operation fails.  
**Rationale:** Users should not lose quota for failed operations they did not receive.  
**Trade-offs:** Refund paths must be carefully maintained; avoid double refunds and ensure the event belongs to the expected operation/user.  
**Key files:** `frontend/lib/usage.js`, `frontend/actions/recipe.actions.js`; inspect scan action for its exact refund handling.

### TD-005 — Use a multi-model AI fallback/hedging strategy

**Status:** Implemented.  
**Decision:** Try Gemma models first and Gemini Flash-Lite as a fallback. If a model is slow beyond its patience window, start the next model; first successful answer wins and slower attempts are aborted.  
**Rationale:** Reduce latency and improve resilience when free-tier models are overloaded or quota-limited.  
**Current source defaults:** 10-second patience for Gemma 4 26B, 8 seconds for Gemma 4 31B, 30-second attempt timeout, 45-second total timeout.  
**Trade-offs:** Hedging can create concurrent upstream requests and consume more provider capacity; cancellation and total deadlines are important.  
**Key file:** `frontend/lib/gemini.js`.

### TD-006 — Return structured Server Action errors instead of relying on thrown messages

**Status:** Implemented.  
**Decision:** Actions catch errors and return structured `{ success: false, error }` results. Safe `UserError` messages can be shown; unexpected errors are reported to Sentry and replaced with generic copy.  
**Rationale:** Next.js production Server Actions hide arbitrary thrown error messages; structured results preserve user-friendly errors without leaking internal details.  
**Trade-offs:** Callers must consistently inspect the returned success state; returned errors do not automatically reach Next.js error monitoring, so explicit Sentry reporting is necessary.  
**Key file:** `frontend/lib/errors.js`.

### TD-007 — Keep recipes shared and enforce case-insensitive title uniqueness

**Status:** Implemented.  
**Decision:** Recipe records are shared in `recipes`, with a unique index on `lower(title)`; user bookmarks are represented separately in `saved_recipes`.  
**Rationale:** Avoid duplicate global recipe records and let multiple users save the same recipe.  
**Trade-offs:** Shared recipe data and ownership/author semantics need care; user-specific state belongs in join tables rather than the shared recipe row.  
**Key file:** `frontend/lib/db/schema.js`.

### TD-008 — Scope pantry mutations to the authenticated owner in SQL

**Status:** Implemented in pantry update/delete actions reviewed.  
**Decision:** Include the authenticated user's owner ID in mutation predicates, not just the pantry item ID.  
**Rationale:** Prevent a user from changing another user's pantry item by submitting a forged ID.  
**Trade-offs:** Every new read/update/delete path for user-owned data must preserve this authorization condition.  
**Key files:** `frontend/actions/pantry.actions.js`, `frontend/lib/checkUser.js`.

### TD-009 — Use local shelf-life heuristics with AI fallback

**Status:** Implemented.  
**Decision:** Use a maintained rule list for common foods first; use a cleaned AI estimate only when no local rule matches. Store use-by dates as calendar dates.  
**Rationale:** Predictable common-item defaults while still handling less common ingredients. Calendar dates avoid time-zone shifts associated with timestamps for a day-only concept.  
**Trade-offs:** Shelf-life estimates are approximate and depend on storage conditions; they are not food-safety guarantees.  
**Key file:** `frontend/lib/expiry.js`.

### TD-010 — Keep request protection and business quotas as separate concerns

**Status:** Implemented.  
**Decision:** Arcjet is used for Shield/bot protection in the request proxy; application plan limits are enforced by Postgres usage events.  
**Rationale:** Security/bot decisions and subscription entitlements have different correctness and failure requirements.  
**Key files:** `frontend/proxy.js`, `frontend/lib/usage.js`.

## Proposed / not yet approved decisions

Add proposals here with:
- Problem being solved.
- Current behavior and source files.
- Proposed change.
- Alternatives considered.
- Security/performance/data migration implications.
- Tests required.
- Explicit status: proposed, accepted, rejected, implemented.

No proposal becomes an implemented decision until the code is changed and verified.
