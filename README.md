<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.png" />
  <img src="docs/brand/logo-light.png" alt="Leftovr" width="300" />
</picture>

**Snap a photo of your fridge. Get recipes you can actually cook tonight.**

An AI cooking assistant that reads your pantry from a photo, suggests meals from what you already have, and writes full step-by-step recipes on demand.

[**Live demo**](https://leftovr.me) · [Case study](docs/CASE_STUDY.md) · [Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Run it locally](#getting-started)

[![CI](https://github.com/RahulGarg-1929/leftovr/actions/workflows/ci.yml/badge.svg)](https://github.com/RahulGarg-1929/leftovr/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-leftovr.me-0a7a3f?logo=vercel)](https://leftovr.me)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Postgres](https://img.shields.io/badge/Neon-Postgres-00e599?logo=postgresql&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/landing-dark.webp" />
  <img src="docs/screenshots/landing.webp" alt="Leftovr landing page" width="900" />
</picture>

</div>

## See it in action

Scan a fridge photo, save the detected ingredients, then ask "What can I cook?":

<p align="center">
  <img src="docs/screenshots/demo.gif" alt="Scanning a fridge photo, saving the ingredients and getting recipe suggestions" width="900" />
</p>

<sub>Recorded from a local build. AI wait times are trimmed; a real scan takes a few seconds to tens of seconds depending on model load.</sub>

## Features

| | |
|---|---|
| 📸 **AI pantry scan** | Upload or take a photo; a vision model lists the ingredients with quantities and a confidence score. You review and edit before anything is saved. |
| 🍳 **What can I cook?** | Recipe ideas ranked by how well they match your pantry, with the few extras you'd still need. |
| ⏳ **Use it up** | Pantry items get use-by dates (suggested from typical shelf lives, editable). Food about to go off is flagged in the pantry and on the dashboard, and recipe ideas use it up first while leaving out anything past its date. |
| 📖 **Recipes on demand** | Type any dish into "How to Cook?" and get ingredients grouped by type, numbered steps with tips, substitutions and nutrition. |
| 🌍 **Browse the world** | Dishes by category and cuisine from TheMealDB, with a Recipe of the Day on the dashboard. |
| 🔖 **Save and export** | Keep a personal collection and download any recipe as a PDF. |
| 🌗 **Light and dark mode** | Follows your device setting, with a toggle in the header. The new theme spreads out in a circle from the toggle (View Transitions API) while the sun morphs into a moon, and it falls back to an instant switch for reduced motion. Both themes are built from one palette so contrast stays readable. |
| 📲 **Installable app** | A PWA: add it to your phone's home screen or install it on desktop, with app icons, shortcuts to Pantry and Recipes, and a friendly offline page. |
| 💳 **Free and Pro plans** | Clerk Billing. Plan limits are enforced in Postgres, and Pro-only content (like nutrition) is removed on the server, not just hidden in the UI. Checkout runs in test mode. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/ai-pantry-scan.webp" alt="AI scan results with confidence scores" /><p align="center"><b>AI pantry scan</b></p></td>
    <td width="50%"><img src="docs/screenshots/pantry.webp" alt="Pantry page with saved ingredients" /><p align="center"><b>Your pantry</b></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/what-can-i-cook.webp" alt="Recipe suggestions matched to the pantry" /><p align="center"><b>What can I cook?</b></p></td>
    <td><img src="docs/screenshots/ai-recipe.webp" alt="AI-generated recipe page" /><p align="center"><b>AI-generated recipe</b></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/recipe-steps.webp" alt="Ingredients and step-by-step instructions with tips" /><p align="center"><b>Steps with tips</b></p></td>
    <td><img src="docs/screenshots/browse-cuisine.webp" alt="Browsing Indian cuisine" /><p align="center"><b>Browse by cuisine</b></p></td>
  </tr>
</table>

### Dark mode

<p align="center"><img src="docs/screenshots/theme-switch.gif" alt="Switching between light and dark mode with a circular reveal" width="720" /></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/dashboard-dark.webp" alt="Dashboard in dark mode" /><p align="center"><b>Dashboard</b></p></td>
    <td width="50%"><img src="docs/screenshots/recipe-steps-dark.webp" alt="Recipe steps in dark mode" /><p align="center"><b>Recipe steps</b></p></td>
  </tr>
</table>

## How it was built

Getting the tutorial version running was the easy part. The interesting work came after: the backend vanishing when a free trial ended, free users getting unlimited AI because the rate limiter failed open, a 20-requests-a-day AI quota, photo scans that hung for up to 87 seconds, and error messages that disappeared in production. **[Read the case study](docs/CASE_STUDY.md)** for each problem and how I solved it.

## Tech stack

| Layer | Tools |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Server Actions), React 19 |
| Database | [Neon](https://neon.com) serverless Postgres, [Drizzle ORM](https://orm.drizzle.team) with versioned SQL migrations |
| Auth and billing | [Clerk](https://clerk.com) (sign-in, subscriptions, plan checks) |
| AI | Google AI Studio: Gemma 4 (vision and text), with Gemini 2.5 Flash-Lite as a fallback |
| Data and images | [TheMealDB](https://www.themealdb.com) for browsing, [Unsplash](https://unsplash.com/developers) for recipe photos |
| Security | [Arcjet](https://arcjet.com) bot protection and Shield WAF in the request proxy |
| Monitoring | [Sentry](https://sentry.io) for crashes, failed actions and AI failures, in the browser and on the server |
| UI | Tailwind CSS 4 with a custom light/dark palette, shadcn/ui (Radix), `next-themes`, lucide icons, `@react-pdf/renderer` |
| Testing | [Vitest](https://vitest.dev), 213 tests, including 88 Postgres-backed tests for limits and actions |
| Hosting and CI | Vercel (migrations run on every deploy), GitHub Actions for lint and tests |

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> P[proxy.js<br/>Arcjet + Clerk]
    P --> APP[Next.js App Router<br/>pages + Server Actions]
    APP --> DB[(Neon Postgres<br/>Drizzle ORM)]
    APP --> AI[Google AI Studio<br/>Gemma 4 → Gemini fallback]
    APP --> MDB[TheMealDB]
    APP --> UNS[Unsplash]
    APP --> CLK[Clerk<br/>users + billing]
```

There is no separate backend. Pages call **Server Actions** in `frontend/actions/`, which talk to Postgres and the AI and data APIs directly. A few design choices worth calling out:

- **Model fallback chain.** `lib/gemini.js` tries Gemma 4 26B, then Gemma 4 31B, then Gemini 2.5 Flash-Lite, all on the free tier of one API key. If a model is busy or rate-limited, the request falls through to the next one. Busy free models can also hang for over a minute, so a model that hasn't answered within 8-10 seconds gets the next one asked in parallel, the first answer wins, and every request gives up after 45 seconds.
- **Race-safe plan limits.** `lib/usage.js` records each AI use in a `usage_events` table inside a transaction that holds a per-user advisory lock, so parallel requests can't slip past the limit. Free users get 10 scans and 5 AI recipes per rolling 30 days.
- **Recipes are cached.** A generated recipe is stored once and served from Postgres to everyone after that. Cached recipes and TheMealDB dishes don't count toward the AI limit.
- **Errors that survive production.** Next.js hides thrown Server Action messages in production, so actions return `{ success: false, error }` (`lib/errors.js`) and the `useFetch` hook turns that into a toast.
- **Error monitoring that sees returned errors too.** Because actions return errors instead of throwing them, `actionError` reports unexpected ones to Sentry itself, and the AI layer reports unusable answers and "every model busy" moments. Browser reports go through the app's own server, so ad blockers don't drop them.
- **Big photos are shrunk in the browser** (`lib/shrink-image.js`) before upload, keeping requests under Vercel's body limit.

### Project structure

```text
leftovr/
├── .github/workflows/ci.yml   # Lint + tests (with a Postgres service) on every push and PR
├── docs/                      # README screenshots and brand assets (logo, app icon)
└── frontend/                  # The Next.js app (Vercel root directory)
    ├── app/                   # Routes: landing, (auth) sign-in/up, (main) dashboard, pantry, recipes
    ├── actions/               # Server Actions: recipes, pantry, TheMealDB
    ├── components/            # Feature components + ui/ (shadcn primitives)
    ├── hooks/use-fetch.js     # Calls a Server Action, tracks loading, shows error toasts
    ├── lib/
    │   ├── db/                # Drizzle schema and client
    │   ├── gemini.js          # AI client with the model fallback chain
    │   ├── usage.js           # Plan limits backed by Postgres
    │   └── ...                # Errors, image shrinking, TheMealDB, helpers
    ├── drizzle/               # SQL migrations
    ├── scripts/migrate.mjs    # Applies migrations (runs before every build)
    ├── tests/                 # Vitest suites
    └── proxy.js               # Arcjet protection + Clerk route guard
```

## Getting started

**Prerequisites:** Node.js 20.9 or newer, and a Postgres database (a free [Neon](https://neon.com) project or a local Postgres both work).

```bash
git clone https://github.com/RahulGarg-1929/leftovr.git
cd leftovr/frontend
npm install
cp .env.example .env.local   # then fill in the values below
npm run db:migrate           # create the tables
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Where to get it |
|---|---|
| `DATABASE_URL` | Neon dashboard, **pooled** connection string (or a local Postgres URL) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | [Clerk dashboard](https://dashboard.clerk.com) → API keys |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Leave as `/sign-in` and `/sign-up` |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) (free tier is enough) |
| `UNSPLASH_ACCESS_KEY` | [Unsplash developers](https://unsplash.com/developers) |
| `ARCJET_KEY` | [Arcjet dashboard](https://app.arcjet.com) |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional. [Sentry](https://sentry.io) project → Settings → Client Keys (DSN). Leave empty to turn monitoring off |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Optional, for the deploy only: upload source maps so Sentry shows readable stack traces |

To try the paid plan locally, create a plan with the slug `pro` in Clerk Billing and use Clerk's test card at checkout.

### Scripts

Run these from `frontend/`:

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Apply migrations, build, and serve the production app |
| `npm run lint` | ESLint (Next.js core web vitals rules) |
| `npm test` | Vitest unit tests |
| `npm run db:migrate` | Apply migrations |
| `npm run db:generate` | Create a migration after changing `lib/db/schema.js` |
| `npm run db:studio` | Open Drizzle Studio to browse tables |

### Tests

```bash
npm test
```

Tests that touch the database (plan limits, pantry and recipe actions) run only when `TEST_DATABASE_URL` points at a **throwaway** database, because they wipe its tables:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/leftovr_test npm test
```

CI runs the full suite, database tests included, against a Postgres service container.

> **Tip:** Next.js hides Server Action errors only in production, so check error handling with `npm run build && npm start`, not `npm run dev`.

## Deployment

The app is deployed on Vercel with the project root set to `frontend/`. Every merge to `master` triggers a deploy, and `npm run build` applies any pending database migrations before building. Neon is connected through Vercel Storage, which provides `DATABASE_URL`.

## Roadmap

- [ ] Move Clerk to production mode with live payments
- [ ] End-to-end browser tests for the scan and recipe flows

## Acknowledgements

Leftovr began as a project built along with a YouTube tutorial. It has since been extended well past it: the Strapi backend was replaced with Postgres and Drizzle, AI moved to a free Gemma 4 model chain, plan limits, server-side Pro gating, production-safe error handling and the test suite were added, and the app got its own name, logo, colour system and dark mode. Recipe data from [TheMealDB](https://www.themealdb.com), photos from [Unsplash](https://unsplash.com) (landing photo by [Leanna Myers](https://unsplash.com/photos/a-bowl-of-rice-and-vegetables-U5goTEzbOzU)).

## License

[MIT](LICENSE) © Rahul Garg

---

<div align="center">

Built by **Rahul Garg** · [GitHub @RahulGarg-1929](https://github.com/RahulGarg-1929)

</div>
