# Leftovr — Architecture

> Living architecture notes based on source files reviewed on 2026-12-14. Re-check paths and behavior against the current branch before implementation work.

## 1. System shape

Leftovr is a Next.js application with no separate Strapi backend in the current documented architecture. Server-rendered pages and client components live in the Next.js App Router. Server Actions in `frontend/actions/` handle authenticated application operations and communicate with PostgreSQL and external APIs.

```mermaid
flowchart TD
    Browser --> Proxy["frontend/proxy.js"]
    Proxy --> App["Next.js App Router"]
    App --> Actions["Server Actions"]
    Actions --> User["checkUser() / Clerk"]
    Actions --> DB[("Neon PostgreSQL")]
    Actions --> AI["Google Generative AI"]
    Actions --> MealDB["TheMealDB"]
    Actions --> Unsplash["Unsplash"]
    App --> Sentry["Sentry"]
    Proxy --> Arcjet["Arcjet Shield + bot detection"]
```

The diagram is intentionally high-level. Individual pages/components and all external call paths should be traced before modifying a feature.

## 2. Request and authentication path

### Request proxy

File: `frontend/proxy.js`

- Uses Clerk's `clerkMiddleware`.
- Applies Arcjet protection before the Clerk route check.
- Arcjet config includes Shield in LIVE mode and bot detection in LIVE mode.
- Search engines and preview bots are explicitly allowed by the bot rule.
- Protected route patterns include `/recipe(.*)`, `/recipes(.*)`, `/pantry(.*)`, and `/dashboard(.*)`.
- Unauthenticated users on protected routes are redirected to sign-in.
- The matcher skips common static assets and includes API routes.

Do not describe Arcjet as the source of plan quota enforcement. Application usage quotas are enforced separately in PostgreSQL.

### Application user resolution

File: `frontend/lib/checkUser.js`

- `checkUser()` is wrapped in React `cache()`, sharing the result within a request.
- It reads the Clerk session using `auth()`.
- It maps Clerk's `userId` to the local `users.clerk_id`.
- It checks the Clerk `pro` plan using `has({ plan: "pro" })`.
- Existing local users have their subscription tier synchronized.
- On first visit, it calls `currentUser()` to obtain profile fields and inserts a local user row, ignoring a duplicate Clerk ID if another request created it concurrently.
- If no authenticated user exists, it returns `null`.

Server Actions call `checkUser()` (often through a local `requireUser()`) and reject unauthenticated access. Middleware route protection is not a substitute for authorization inside data operations.

## 3. Database model

File: `frontend/lib/db/schema.js`

### Tables

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `users` | Local application profile linked to Clerk | `clerk_id` unique; `subscription_tier` enum-like text (`free`, `pro`). |
| `recipes` | Shared recipe records | JSONB ingredients/instructions and optional nutrition/tips/substitutions; unique index on `lower(title)`. |
| `saved_recipes` | User bookmarks | Foreign keys to users and recipes; unique user/recipe pair. |
| `pantry_items` | User-owned ingredients | Owner FK, name, quantity, optional `expires_at`, `is_sample`; owner index. |
| `usage_events` | Metered AI activity | User FK, kind (`pantry_scan`, `pantry_suggestions`, `recipe_generation`), timestamp; user/kind/time index. |

### Relationship summary

- A Clerk identity maps to one local `users` row through unique `clerk_id`.
- A user owns many pantry items.
- A user can save many recipes through `saved_recipes`.
- A recipe can be saved by many users.
- Recipes are shared records, not duplicated per user; `author_id` is nullable and set null if the author row is deleted.
- Usage events belong to a user and are deleted with that user.

### Data isolation

The schema provides ownership relationships, but actual authorization depends on query predicates. For example, pantry update/delete operations include both the item ID and the authenticated user's owner ID in the database condition. Always preserve this pattern when adding user-owned data operations.

## 4. Server Action patterns

Relevant files reviewed:
- `frontend/actions/pantry.actions.js`
- `frontend/actions/recipe.actions.js`
- `frontend/lib/errors.js`

Common pattern:
1. Resolve the authenticated local user.
2. Parse and validate form inputs.
3. Query/update rows with ownership constraints where applicable.
4. Return a structured success object.
5. Catch errors and pass them through `actionError()`.

The code intentionally returns `{ success: false, error }` rather than exposing arbitrary thrown Server Action errors. `UserError` messages are safe to show; unexpected errors are logged, sent to Sentry, and replaced with a generic message.

## 5. AI integration

File: `frontend/lib/gemini.js`

- Uses `@google/generative-ai` and `GEMINI_API_KEY`.
- Model order in the reviewed source:
  1. `gemma-4-26b-a4b-it`
  2. `gemma-4-31b-it`
  3. `gemini-2.5-flash-lite`
- The first two models have patience windows; a slower model can be hedged by starting the next model.
- Individual attempts have a 30-second timeout by default.
- Total generation time has a 45-second deadline by default.
- When an answer wins, the shared abort signal cancels slower attempts.
- Temporary overload/quota failures are handled differently from fatal errors.
- Sentry receives warning messages when all models are busy, out of daily quota, or too slow.

AI output is not automatically trusted. Recipe actions parse JSON and check required structures before saving/returning it. Keep validation at the boundary between model output and application data.

## 6. Usage limits and concurrency

File: `frontend/lib/usage.js`

Current source constants:
- Free pantry scans: 10 per rolling 30-day window.
- Free AI recipes: 5 per rolling 30-day window.
- Pro: 1,000 per day as a practical abuse cap; UI summary represents Pro as unlimited.
- `pantry_suggestions` and `recipe_generation` share the `ai_recipes` bucket.

`consumeUsage()` runs inside a database transaction and takes a per-user/per-limit PostgreSQL transaction advisory lock before counting and inserting the usage event. This prevents simultaneous requests from all observing the same remaining quota and exceeding the limit.

`refundUsage()` deletes the event when a metered operation fails. Keep refunds paired with the correct event ID and consider failure paths when changing action logic.

Arcjet remains request protection; Postgres is the authoritative metering mechanism.

## 7. Pantry expiry and recipe suggestion flow

File: `frontend/lib/expiry.js` and `frontend/actions/recipe.actions.js`

- Expiry dates are calendar-day strings (`YYYY-MM-DD`) and the schema uses PostgreSQL `date`.
- Shelf-life rules map common ingredient names to typical durations; long-life staples can resolve to no date.
- AI shelf-life guesses are used only when the local rules do not recognize an item.
- `SOON_DAYS` is 3.
- Expired items are excluded from pantry-based recipe prompts.
- Ingredients nearing expiry are passed to the AI as "use it up first".
- Returned suggestions are ranked by how well they use expiring ingredients.
- Client local date is accepted only if valid and within one day of the server date.

These are heuristic estimates, not food-safety guarantees. Avoid presenting suggested shelf life as authoritative food safety advice.

## 8. External services

| Service | Role | Notes |
|---|---|---|
| Clerk | Authentication and plan/subscription check | User tier is synchronized into local DB. README says checkout is in test mode. |
| Neon PostgreSQL | Application database | Accessed with `pg` and Drizzle ORM. |
| Google AI Studio / Generative AI SDK | Ingredient recognition and recipe generation | Model chain is in `lib/gemini.js`; inspect scan action for image input specifics. |
| Arcjet | Shield/WAF and bot detection | Configured in `proxy.js`; not used as authoritative usage quota store. |
| Sentry | Error and AI failure monitoring | Used by error handling and AI orchestration. |
| TheMealDB | Browse/search recipe catalogue | Documented by README; trace its helper/action before changing integration. |
| Unsplash | Recipe imagery | Recipe action fetches image results when access key is configured. |
| Vercel | Hosting/deployment | README documents `frontend/` as deployment root and migrations during build. |

## 9. Build, tests and CI

File: `.github/workflows/ci.yml`

- GitHub Actions workflow runs on pushes to `master` and pull requests.
- Uses Node version from `.nvmrc`.
- Installs dependencies with `npm ci`.
- Starts a PostgreSQL 16 service.
- Runs `npm run lint` and `npm test` from `frontend/`.
- Database tests receive `TEST_DATABASE_URL`.

File: `frontend/package.json`

- `build` runs `node scripts/migrate.mjs && next build`.
- `db:generate` runs Drizzle Kit migration generation.
- `db:migrate` runs the migration script.
- `test` runs Vitest.

Never run database tests against a valuable database: repository README warns that database-backed tests may wipe their test tables. Use a throwaway test database.

## 10. Architecture review checklist

Before changing a feature, trace:
- Page/component entry point and client/server boundary.
- Server Action or route handler.
- Authentication and authorization checks.
- Schema and migration impact.
- Input validation and AI output validation.
- Usage metering/refund behavior, if AI is involved.
- Error reporting and user-facing error behavior.
- Tests and CI coverage.
- External service timeouts, quotas and failure modes.
