# Leftovr — Project Overview

> Living project context. Implementation claims must be re-verified against the current `master` branch before being treated as current.

**Repository:** [RahulGarg-1929/leftovr](https://github.com/RahulGarg-1929/leftovr)  
**Default branch:** `master`  
**Last context review:** 2026-12-14

## 1. What Leftovr is

Leftovr is an AI-powered cooking assistant that helps people cook with ingredients they already have. A user can scan a fridge or pantry image, review detected ingredients, maintain a personal pantry, and discover or generate recipes. Recipe suggestions consider pantry availability and food nearing its use-by date.

Leftovr is **not** an e-commerce application, price tracker, or price-drop notification system.

## 2. Core user journey

1. A user signs in.
2. The user scans a fridge/pantry image or adds ingredients to the pantry.
3. AI identifies ingredients; the user reviews/edits scan results before saving.
4. Pantry items are stored against the signed-in user, with optional quantities and use-by dates.
5. The user requests recipe ideas based on pantry contents or generates a recipe by name.
6. Pantry suggestions exclude expired items and prioritize ingredients nearing expiry.
7. Users can browse external recipe data, view recipe details, save/bookmark recipes, and export recipes as PDFs.

## 3. Product capabilities

| Capability | Current understanding | Evidence / caveat |
|---|---|---|
| AI pantry scan | Present in product and documented workflow | README and case study describe image recognition; inspect scan UI/action/AI helper before changing implementation. |
| Personal pantry | Implemented | `pantry_items` schema and pantry Server Actions are present. |
| Expiry/use-it-up logic | Implemented | `frontend/lib/expiry.js` contains shelf-life rules, date validation and urgency helpers; recipe action filters expired items and ranks use-it-up suggestions. |
| Pantry-based recipe suggestions | Implemented | `getRecipesByPantryIngredients` in `frontend/actions/recipe.actions.js`. |
| Recipe generation by name | Implemented | `getOrGenerateRecipe` in `frontend/actions/recipe.actions.js`. |
| Shared recipe catalogue/cache | Implemented | `recipes` table uses a case-insensitive unique title index; generation checks for an existing recipe first. |
| Saved/bookmarked recipes | Implemented | `saved_recipes` table and save/remove actions. |
| Recipe browsing | Documented as implemented | README describes TheMealDB and Recipe of the Day; trace relevant action/components before making detailed claims. |
| PDF export | Documented as implemented | README lists `@react-pdf/renderer`; inspect export component before changing it. |
| Free/Pro plans | Implemented in application logic | Clerk plan check and Postgres usage limits exist; README says Clerk Billing checkout is currently in test mode. |
| PWA/offline page | Documented as implemented | README describes installability and offline page; inspect manifest/service worker and related files for implementation details. |
| Light/dark mode | Documented as implemented | README describes theme toggle and reduced-motion fallback; inspect theme components before modifying. |

## 4. Technology stack (verify before relying on versions)

The checked-in `frontend/package.json` identifies:
- Next.js `16.5.1`
- React / React DOM `19.2.3`
- Tailwind CSS 4
- Neon-compatible PostgreSQL through `pg`
- Drizzle ORM `^0.45.4`
- Clerk `@clerk/nextjs ^6.39.11`
- Google Generative AI SDK `@google/generative-ai ^0.24.1`
- Arcjet `@arcjet/next ^1.17.0`
- Sentry `@sentry/nextjs ^11.25.0`
- Vitest `^5.1.2`
- Vercel deployment and GitHub Actions CI are described in README/case study.

Other integrations documented by README include TheMealDB for recipe browsing and Unsplash for recipe imagery.

## 5. Repository layout (high-level)

```
leftovr/
├── .github/workflows/ci.yml
├── docs/
│   ├── CASE_STUDY.md
│   └── project/                 # Long-lived project context documents
└── frontend/
    ├── app/                     # Next.js App Router routes/layouts
    ├── actions/                 # Server Actions
    ├── components/              # UI and feature components
    ├── hooks/                   # Client hooks
    ├── lib/
    │   ├── db/                  # Drizzle schema and DB access
    │   ├── gemini.js            # Google AI model orchestration
    │   ├── usage.js             # Postgres-backed usage limits
    │   ├── expiry.js             # Pantry shelf-life and urgency logic
    │   ├── checkUser.js         # Clerk-to-database user resolution
    │   └── errors.js             # Safe Server Action error handling
    ├── drizzle/                 # SQL migrations
    ├── scripts/                 # Migration/build scripts
    ├── tests/                   # Vitest suites
    ├── proxy.js                 # Arcjet + Clerk request middleware
    └── package.json
```

## 6. Product principles

- Help users make use of food they already own.
- Do not treat AI output as automatically trustworthy; validate and normalize it before persistence/use.
- Keep user-owned pantry and saved data scoped to the authenticated user.
- Enforce usage limits on the server, not only in the UI.
- Give clear, safe errors to users and report unexpected failures.
- Prefer incremental changes that preserve existing behavior.

## 7. Source-of-truth rules

1. Current source code and migrations on the active branch are authoritative for implementation.
2. Tests are evidence of expected behavior, but confirm that they cover the behavior in question.
3. README and case study explain intent and history; they may lag behind code.
4. These context documents summarize knowledge and decisions; they do not override code.
5. For every new technical task, inspect the relevant files and trace the full path before asserting how it works.

## 8. Important distinction

A capability described in product copy is not proof of its precise implementation. When the code has not been inspected, say **documented** or **not yet verified**, rather than claiming a specific implementation detail.
