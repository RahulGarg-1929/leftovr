# Servd

A full-stack web application built as a learning project by following a YouTube tutorial and implementing the project end-to-end with a separate frontend and backend architecture.

## Overview

Servd is an AI cooking assistant. Snap a photo of your fridge, and it tells you what you can cook.

- **AI pantry scan**: Google Gemma 4 (vision) detects ingredients from a photo
- **AI recipes**: generates full recipes (with nutrition, tips and substitutions) and suggests meals from your pantry
- **Recipe browsing**: categories and cuisines from TheMealDB, with images from Unsplash
- **Saved recipes** and **PDF download**
- **Free and Pro plans** with Clerk billing and monthly usage limits tracked in Postgres

**Live demo:** https://servd-theta.vercel.app

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Actions), React 19
- **Database:** Neon (serverless Postgres) with Drizzle ORM
- **Auth & billing:** Clerk
- **AI:** Google AI Studio: Gemma 4, with Gemini Flash-Lite as fallback
- **Security:** Arcjet (bot protection and WAF)
- **Styling:** Tailwind CSS, shadcn/ui
- **Hosting:** Vercel

> The app originally used Strapi as a separate backend. It now talks to Postgres directly from Next.js Server Actions, so there is one less service to host.

---

## Project Structure

```bash
servd/
├── frontend/
│   ├── app/            # Pages (App Router)
│   ├── actions/        # Server Actions (recipes, pantry, MealDB)
│   ├── components/
│   ├── lib/
│   │   ├── db/         # Drizzle schema and database client
│   │   └── checkUser.js
│   ├── drizzle/        # SQL migrations
│   └── scripts/        # migrate.mjs (runs before each build)
└── README.md
```

---

## Getting Started

### 1) Clone the repository

```bash
git clone https://github.com/RahulGarg-1929/servd.git
cd servd/frontend
npm install
```

### 2) Create a database

Create a free Postgres database at [neon.com](https://neon.com) and copy its **pooled** connection string.

### 3) Add environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local` with your database URL and your Clerk, Gemini, Unsplash and Arcjet keys.

### 4) Create the tables and run the app

```bash
npm run db:migrate
npm run dev
```

### Database commands

| Command | What it does |
|---|---|
| `npm run db:migrate` | Applies migrations (also runs automatically on `npm run build`) |
| `npm run db:generate` | Creates a new migration after changing `lib/db/schema.js` |
| `npm run db:studio` | Opens a visual table browser |

### Tests

```bash
npm test
```

Unit tests live in `frontend/tests`. The ones that use the database (plan limits, pantry and recipe actions) run only when `TEST_DATABASE_URL` points at a throwaway Postgres database, because they wipe its tables:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/servd_test npm test
```

---

## Learning Goals

This project was built to learn and practice:

- Full-stack folder architecture
- Building reusable frontend components
- Server Actions and a typed SQL schema with Drizzle ORM
- Database migrations
- Managing environment variables
- Integrating AI (Gemma 4 and Gemini via Google AI Studio), auth and billing (Clerk), bot protection (Arcjet), and plan usage limits in Postgres

---

## Current Status

- [x] Full-stack app with AI features
- [x] Deployed on Vercel with a Neon Postgres database
- [x] Add deployment links
- [ ] Add screenshots
- [ ] Add tests

---

## Future Improvements

- Add authentication/authorization improvements
- Improve UI/UX and responsiveness
- Add error handling and loading states everywhere
- Add unit/integration tests

---

##  Acknowledgement

This project was inspired by a YouTube tutorial and recreated as a personal learning exercise.

---

## Contact

**Rahul Garg**  
GitHub: [RahulGarg-1929](https://github.com/RahulGarg-1929)
