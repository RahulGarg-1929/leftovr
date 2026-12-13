# Leftovr — Software Engineering Interview Preparation

> Interview notes should describe the code that exists today. Re-open the cited files before using details in an interview, especially after new commits.

## 1. 30-second project introduction

"Leftovr is an AI-powered cooking assistant. Users can scan a fridge or pantry image, manage the detected ingredients in a personal pantry, and get recipe suggestions based on what they already have. It also considers use-by dates so ingredients nearing expiry are prioritized. I built it as a Next.js application with PostgreSQL and Drizzle, Clerk authentication, and a Google Generative AI integration. I focused on making the product reliable beyond the happy path, especially around database-backed usage limits, AI model failures, data ownership and production error handling."

Adjust "I built" to accurately reflect your personal contribution and the work you can explain.

## 2. Two-minute architecture explanation

"Leftovr uses the Next.js App Router. The browser sends requests to the Next.js application. The request proxy applies Arcjet Shield and bot detection, then Clerk handles authentication and protects application routes. Server Actions contain the main application operations. They resolve the signed-in user through Clerk and map that identity to a local PostgreSQL user record. Drizzle ORM is used to query Neon PostgreSQL.

The database stores users, shared recipes, saved recipes, pantry items and usage events. Pantry data is owned by a user, and mutation queries include the authenticated owner's ID. AI operations use Google's Generative AI SDK through a helper that tries multiple models and applies timeouts and fallback behavior. Usage limits are checked transactionally in Postgres rather than relying on the external bot-protection service. Sentry captures unexpected errors and AI availability problems. GitHub Actions runs lint and tests, including database-backed tests against a PostgreSQL service."

## 3. Important technical topics to master

### A. Why Next.js Server Actions and no separate backend?
- Server Actions execute server-side and can perform authenticated database operations.
- The application avoids operating a separate Strapi service.
- Trade-off: server-side actions must be carefully authorized and validated; route middleware alone is not enough.
- Files: `frontend/actions/`, `frontend/proxy.js`.

### B. Why PostgreSQL + Drizzle?
- PostgreSQL provides relational constraints, transactions, indexes and JSONB for structured recipe payloads.
- Drizzle provides typed schema/query construction while retaining SQL-level control.
- Migrations make schema evolution explicit.
- Files: `frontend/lib/db/schema.js`, `frontend/drizzle/`.

### C. How does Clerk authentication connect to the database?
- Clerk's user ID is stored in the local `users.clerk_id` column.
- `checkUser()` reads the session, looks up the local user and creates the row on first visit.
- Subscription tier is derived from Clerk's `pro` plan check and synchronized locally.
- Files: `frontend/lib/checkUser.js`, `frontend/proxy.js`.

### D. How do you prevent users from accessing another user's pantry?
- Resolve the authenticated local user on the server.
- Include both the resource ID and owner ID in the database predicate.
- Never trust a user ID supplied by the browser as proof of ownership.
- Files: `frontend/actions/pantry.actions.js`, `frontend/lib/checkUser.js`.

### E. How are AI usage limits enforced safely?
- Every metered action creates a row in `usage_events`.
- Count relevant events in the rolling time window.
- Execute count and insert in one transaction.
- Acquire a per-user/per-limit PostgreSQL advisory transaction lock before checking.
- This prevents parallel requests from all seeing the same remaining quota and overspending it.
- Refund the event if the AI operation fails.
- Files: `frontend/lib/usage.js`, `frontend/lib/db/schema.js`.

**Interview follow-up:** Why not just check the count and insert without a lock?  
Because two concurrent requests can both read (for example) 4 uses out of 5, both conclude a use is available, and both insert. The lock serializes that critical section for the same user and limit.

### F. Why not use Arcjet for subscription limits?
- Arcjet is configured for request protection (Shield and bot detection).
- The case study reports the remote rate limiter failed open after quota exhaustion.
- Business entitlements need an authoritative store controlled by the application.
- PostgreSQL now stores and enforces usage events.
- Files: `frontend/proxy.js`, `frontend/lib/usage.js`.

### G. How does the AI fallback strategy work?
- The helper tries Gemma 4 26B, then Gemma 4 31B, then Gemini 2.5 Flash-Lite.
- If an earlier model is slow beyond its patience window, the next model can be started in parallel.
- The first usable answer wins; slower requests are aborted.
- Per-attempt and total timeouts bound waiting time.
- Temporary overload/quota errors can move to the next model; fatal errors are treated differently.
- File: `frontend/lib/gemini.js`.

### H. How do you handle unreliable AI output?
- Ask for a constrained JSON structure.
- Parse the response.
- Check required arrays/fields before using it.
- Normalize controlled values such as recipe title/category/cuisine.
- Report malformed output to Sentry rather than persisting incomplete data.
- File: `frontend/actions/recipe.actions.js`; inspect scan action for its own validation path.

### I. How does "use it up" work?
- Ingredient names are matched against local shelf-life rules.
- A date-only value is stored in PostgreSQL.
- Items are categorized by expiry urgency.
- Expired items are excluded from recipe suggestions.
- Soon-to-expire ingredients are emphasized in the AI prompt.
- Suggestions are ranked to prioritize using those ingredients.
- File: `frontend/lib/expiry.js` and recipe action.

Be clear that shelf-life rules are estimates, not food-safety guarantees.

### J. Why return errors instead of throwing from Server Actions?
- Next.js production hides arbitrary thrown Server Action messages.
- The app returns a controlled success/error object.
- Known user-facing errors can be shown; unexpected errors are sent to Sentry and replaced with generic text.
- File: `frontend/lib/errors.js`.

## 4. Database schema questions

Be ready to draw and explain:
- `users` 1-to-many `pantry_items`
- `users` many-to-many `recipes` through `saved_recipes`
- `users` 1-to-many `usage_events`
- `recipes.author_id` is nullable and references users.
- Unique index on `lower(recipes.title)` prevents case-only duplicate titles.
- Unique index on `(saved_recipes.user_id, saved_recipes.recipe_id)` prevents duplicate bookmarks.

Know why recipe ingredients/instructions use JSONB and what trade-offs that creates compared with normalized child tables.

## 5. Trade-offs and limitations worth discussing honestly

- **Shared recipe cache:** avoids regenerating the same title, but global recipe records need clear quality, ownership and moderation rules.
- **JSONB recipe fields:** flexible for AI-shaped data, but less relationally constrained and harder to query deeply.
- **Heuristic expiry dates:** practical defaults, but actual shelf life varies with storage and handling.
- **AI hedging:** improves latency under model congestion, but may temporarily create multiple upstream requests.
- **Server Actions:** simplify full-stack flow, but require disciplined server-side validation and authorization.
- **Pro cap:** UI may say unlimited while backend keeps a high abuse cap; explain the distinction.
- **Test billing:** README describes Clerk checkout as test mode; do not claim live payments without checking current configuration.

## 6. Likely interview questions

1. Explain Leftovr end to end.
2. Why did you choose Next.js instead of a separate frontend/backend architecture?
3. How does a user authenticate, and how is that user represented in your database?
4. How do you stop one user from editing another user's pantry?
5. Explain your database schema and relationships.
6. Why do recipes use JSONB?
7. How do you prevent duplicate recipes?
8. How do you enforce usage limits when multiple requests arrive simultaneously?
9. What is a PostgreSQL advisory lock?
10. Why is usage metering in PostgreSQL instead of Arcjet?
11. What happens when the AI provider is overloaded?
12. How do model timeouts and fallback work?
13. How do you validate AI-generated JSON?
14. How do you decide which ingredients are expiring?
15. How do you handle errors in production?
16. What does Sentry monitor?
17. What does the CI workflow run?
18. What would you improve next, and why?

## 7. How to prepare each answer

For every major feature, be able to explain:
1. User problem.
2. UI entry point.
3. Server Action/API entry point.
4. Authentication and authorization.
5. Database tables/queries.
6. External service calls.
7. Validation and error handling.
8. Tests.
9. Trade-offs and failure modes.

Do not memorize the paragraphs above as a script. Use them as a map, then trace the source and explain the code in your own words.
