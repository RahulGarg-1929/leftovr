# Leftovr — Implementation Status

> Snapshot reviewed on 2026-12-14. This is a point-in-time guide, not a substitute for checking the current branch. "Verified" means the named source was retrieved during this review; "documented" means the README/case study describes it but the full implementation path was not traced in this pass.

## Status summary

| Area | Status | Evidence / next verification |
|---|---|---|
| Next.js app and dependency stack | Verified | `frontend/package.json`. |
| Clerk authentication integration | Verified | `frontend/proxy.js`, `frontend/lib/checkUser.js`. |
| Arcjet request protection | Verified | `frontend/proxy.js`. |
| PostgreSQL + Drizzle schema | Verified | `frontend/lib/db/schema.js`. |
| Pantry create/update/delete | Partially verified | Pantry actions were retrieved; inspect all exported actions and scan flow for complete coverage. |
| AI pantry image recognition | Documented; full flow not traced in this review | README/case study; inspect scan action, upload UI, image resize helper and prompt/output validation. |
| Pantry expiry and urgency | Verified | `frontend/lib/expiry.js`; recipe suggestion action uses expiry helpers. |
| Pantry-based recipe suggestions | Verified | `getRecipesByPantryIngredients` in `frontend/actions/recipe.actions.js`. |
| Generate recipe by name | Verified | `getOrGenerateRecipe` in `frontend/actions/recipe.actions.js`. |
| Recipe shared cache and unique title | Verified | Recipe action and unique index in schema. |
| Save/remove recipe | Verified | Recipe actions and `saved_recipes` schema. |
| TheMealDB browsing | Documented; full flow not traced | README; inspect `lib/mealdb.js`, related actions and browse components. |
| Unsplash recipe images | Verified at action level | `fetchRecipeImage` in `frontend/actions/recipe.actions.js`. |
| PDF recipe export | Documented; export flow not traced | README and dependency; inspect PDF component and download route/action. |
| Free/Pro usage limits | Verified | `frontend/lib/usage.js`; Clerk plan sync in `checkUser.js`. |
| Pro-only content server-side gating | Documented; exact helper not fully traced | README; inspect `lockProContent` and all recipe response paths. |
| Structured Server Action errors | Verified | `frontend/lib/errors.js` and recipe action usage. |
| Sentry monitoring | Verified at error/AI helper level | `frontend/lib/errors.js`, `frontend/lib/gemini.js`; inspect Sentry config and browser reporting. |
| PWA / offline behavior | Documented; implementation not traced | README; inspect manifest, service worker, offline route and install UI. |
| Light/dark theme | Documented; implementation not traced | README; inspect theme provider, toggle and CSS variables. |
| GitHub Actions CI | Verified | `.github/workflows/ci.yml`. |
| Deployment on Vercel | Documented | README; live Vercel settings are not verified from repository source. |
| Automated test count | Documented as 213 tests (88 DB-backed) | README/case study; test suite not enumerated in this review. |
| Clerk checkout / live billing | README says checkout is in test mode | Confirm current Clerk dashboard/deployment configuration before any claim about live payments. |

## Verified source facts

### Authentication and user records
- Clerk middleware runs in `frontend/proxy.js`.
- Protected paths include dashboard, pantry and recipe routes.
- `checkUser()` reads Clerk auth, finds or creates the local DB user, and synchronizes the `pro` tier.

### Database
- Schema defines `users`, `recipes`, `saved_recipes`, `pantry_items`, and `usage_events`.
- Recipe title uniqueness is case-insensitive.
- Pantry rows carry `owner_id` and optional date-only `expires_at`.
- Saved recipes have a unique user/recipe pair.

### AI
- `lib/gemini.js` uses Gemma 4 26B, Gemma 4 31B, then Gemini 2.5 Flash-Lite.
- The helper supports retries, per-attempt timeout, hedged model requests, total timeout, aborting slower requests, and Sentry warnings.
- Recipe actions parse model output and reject malformed/incomplete structures before inserting.

### Usage limits
- Free: 10 scans and 5 AI recipe operations per rolling 30 days.
- Pantry suggestions and new recipe generation share the AI recipe bucket.
- Pro: internal cap 1,000/day; summary treats Pro as unlimited.
- The count/check/insert is protected by a per-user/per-limit transaction advisory lock.
- Failed recipe generation/suggestion calls refund usage.

### Expiry
- `SOON_DAYS = 3`.
- Expiry values are date-only strings.
- Expired pantry items are omitted from pantry-based recipe prompts.
- Expiring-soon ingredients are explicitly emphasized in the AI prompt and suggestions are ranked by use-it-up value.

## Known documentation caveats

- README/case study describe product-level capabilities, performance outcomes and test counts. Those claims should be rechecked against current code/tests before being used in an interview or external publication.
- "Pro is unlimited" is a user-facing description; source code still applies an internal 1,000-per-day cap.
- Shelf-life values are heuristic estimates and should not be described as guaranteed food-safety advice.
- Checkout is described as test mode in README; do not claim live production payments without checking current billing configuration.
- A feature being visible in README does not prove its exact present-day implementation.

## Work-in-progress / follow-up audit queue

These are verification tasks, not claims that the features are broken:
1. Trace complete pantry scan path: upload UI → image shrinking → Server Action → AI prompt/response parsing → usage event → persistence.
2. Trace all pantry actions and confirm owner scoping on every read and mutation.
3. Trace recipe browse/TheMealDB integration and Recipe of the Day.
4. Trace PDF export and ensure generated content is safely rendered.
5. Trace server-side Pro content filtering across every recipe response path.
6. Audit PWA manifest, service worker cache rules and offline route.
7. Inventory tests and map important invariants to specific test files.
8. Verify deployment configuration and billing mode from current operational settings when needed.
