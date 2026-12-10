# Building Leftovr: what broke, and how I fixed it

[Leftovr](https://leftovr.me) is an AI cooking assistant. You snap a photo of your fridge, it lists what's inside, and it suggests meals you can cook with what you already have, starting with the food that's about to go off.

It started as a project I built along with a YouTube tutorial: a Next.js app with a Strapi backend, Clerk for sign-in and Google's Gemini for the AI. Getting it running was the easy part. Keeping it running on free tiers, making it honest, and turning it into something I'd be proud to show is where I learned the most. This is the story of the problems I hit along the way and how I solved them.

![Leftovr landing page](screenshots/landing.webp)

## The short version

- **The backend disappeared** when the Strapi Cloud trial ended. I replaced it with Neon Postgres and Drizzle ORM, called directly from Next.js Server Actions.
- **Free users had unlimited AI**, because the rate limiter failed open. I moved plan limits into Postgres, with a lock so parallel requests can't slip past.
- **The AI had a 20-requests-a-day ceiling** on Gemini's free tier. I switched to Gemma 4 with a fallback chain of three models on the same free key.
- **Photo scans could hang for up to 87 seconds** when the free models were busy. Timeouts, racing models in parallel and smaller uploads brought real scans to 11 to 17 seconds.
- **Every error message vanished in production.** Next.js hides thrown Server Action errors, so actions now return their errors, and Sentry reports the unexpected ones.
- **The site made claims it couldn't back up.** I removed every fake stat and wrote copy that's true.
- Then I made it its own: a **rebrand** from Servd to Leftovr with **dark mode**, an **installable PWA**, **"use it up" expiry alerts**, a **performance pass** and **213 tests** running in CI.

## 1. The backend disappeared

The tutorial used Strapi as a separate backend. One day the live site stopped working: the Strapi Cloud trial had ended and the project was deleted along with it.

Rather than find another place to host Strapi, I asked whether I needed a separate backend at all. Next.js Server Actions already ran on the server, so they could talk to a database directly. I moved to **Neon** (serverless Postgres) with **Drizzle ORM**:

- A Drizzle schema for users, recipes, saved recipes and pantry items, with versioned SQL migrations.
- A migration script that runs before every `next build`, so Vercel updates the database on every deploy and I never have to remember to do it by hand.
- Unique indexes that stop duplicate recipes (by title, ignoring case) and duplicate saves.
- Pantry edits and deletes scoped to the signed-in user inside the query itself, so one user can't touch another's items even with a forged request.

One fewer service to host, and one fewer thing that can expire on me.

## 2. Free users were getting unlimited AI

Leftovr has a Free plan and a Pro plan. Free users get 10 photo scans and 5 AI recipes a month. Or they were supposed to.

The limits were enforced by Arcjet's rate limiter, and when I tested them, nothing stopped me. Digging into Arcjet's dashboard, I found every request logged as an error, yet still allowed. The account had no remote quota left, and the SDK **fails open**: when it can't reach a decision, it lets the request through. That's a sensible default for bot protection, but it meant my paid-plan limits were doing nothing.

I didn't want billing rules to depend on a third-party service I couldn't see into, so I moved them into my own database:

- Every AI use is a row in a `usage_events` table. Limits are counted over a rolling 30-day window.
- The check-and-insert runs in a transaction holding a **per-user Postgres advisory lock**. Without it, ten requests fired at once could all read "9 used" and all get through.
- Failed AI calls are **refunded**, so users aren't charged for errors they didn't cause.

```js
return db.transaction(async (tx) => {
  await tx.execute(sql`select pg_advisory_xact_lock(${user.id}, hashtext(${limitName}))`);
  const [{ used }] = await tx.select({ used: count() }).from(usageEvents).where(/* this user, this limit, in the window */);
  if (used >= max) return { allowed: false, used, limit: max };
  // ...record the use and let it through
});
```

To prove it worked, I fired 20 scans in parallel from one Free user. Exactly 10 went through. Arcjet still runs bot protection and its Shield firewall, which work locally without its servers.

## 3. Twenty requests a day

With limits fixed, the next wall was Google's. Gemini 2.5 Flash-Lite's free tier allows **20 requests a day** for the whole app. A few people trying it out would use that up before lunch.

I wanted to keep the app free to run, so I looked at what else the same Google AI Studio key could reach. **Gemma 4** handles images and text and has a far larger free allowance. So the AI layer became a chain: Gemma 4 26B first, then Gemma 4 31B, then Gemini Flash-Lite as a last resort, all on one key.

Gemma was slow at first, around 35 seconds for a photo scan, because it "thinks" before answering. Setting its thinking level to minimal (and stripping the thinking text out of the answer) brought a scan down to about 5 to 10 seconds with the same results.

## 4. Scans that hung for 87 seconds

Free models get busy. When Gemma was under load, a single call could hang for anywhere from 25 to 87 seconds with no answer and no error. To a user, that looks like a broken app.

Waiting for each model in turn wasn't good enough, so I changed how the chain works:

- Every request has a **30-second timeout**, and the whole thing gives up after **45 seconds** with a friendly "our AI is busy" message.
- Each model gets a **patience window** (10 seconds for Gemma 26B, 8 for Gemma 31B). If it hasn't answered by then, the next model is asked **in parallel**. The first answer wins and the others are cancelled.
- A fast "busy" error still falls straight through to the next model, so Flash-Lite's tiny daily quota is only spent when both Gemma models are struggling.
- Photos are shrunk in the browser to 1024px before upload. I checked first: the models see both sizes at the same resolution (384 input tokens) and found the same ingredients.
- Loaders show "still working" notes after 8, 18 and 35 seconds, so a slow answer doesn't feel like a dead one.

I tested it during a period when Gemma was busy: four real scans through the app took between **10.7 and 17.2 seconds**.

## 5. Errors that vanished in production

Everything looked fine in development. Then I ran a production build and every error message turned into "An error occurred in the Server Components render."

Next.js hides the message of any error thrown from a Server Action in production, so it can't leak server details. Reasonable, but it meant users never saw "You've used all 10 free scans this month" or "Name is required". They saw gibberish.

The fix was a small pattern: actions **return** `{ success: false, error }` instead of throwing. Errors I wrote on purpose (a `UserError`) are shown as they are, and anything unexpected gets a generic message. A `useFetch` hook turns the result into a toast.

That created a second problem later. When I added **Sentry**, returned errors never reached Next.js's error handling, so Sentry never saw them. So `actionError` reports unexpected errors to Sentry itself, and the AI layer reports "every model busy" moments and AI answers it couldn't parse (with the start of the answer, so prompt problems show up). Browser reports go through the app's own server, so ad blockers don't drop them.

The lesson I keep coming back to: always test with `next build && next start`, not just `next dev`.

## 6. Smaller bugs worth telling

Testing every feature end to end with real Free and Pro test users turned up a handful more:

- **Pro content leaked to Free users.** Nutrition, chef tips and substitutions were sent to the browser and hidden with a CSS blur, and the tips were in the PDF download too. Now the server strips them before the page ever gets them.
- **Most phone photos failed to scan.** Server Actions have a 1 MB body limit by default, and phone photos are bigger. Photos are now resized in the browser, and the server checks type and size before counting a scan.
- **Most cuisines were empty.** TheMealDB lists about 195 cuisines but only 63 have meals, and it files meals under the country ("India", not "Indian"). The dashboard now lists only cuisines with meals and looks them up the right way.

## 7. Making the copy honest

The tutorial's landing page said things like "#1 AI Cooking Assistant", "10k+ cooks joined last month" and "App Store Rating 4.9". None of it was true. There's no App Store app.

I removed every claim I couldn't back up and replaced the stats with real ones: 10 free scans, 5 AI recipes, 60+ cuisines, $0 to start. The pricing section says plainly that checkout runs in test mode. It's a small change, but anyone reading the site should be able to trust it.

## 8. Making it my own

The app was still called Servd and still looked like the tutorial. I renamed it **Leftovr** (on the domain [leftovr.me](https://leftovr.me)) and gave it a real identity:

- A "Sprout Bowl" logo drawn as SVG so it follows the theme, plus new icons and a share image.
- A herb-green and saffron palette in place of the tutorial's orange.
- **Dark mode** that follows the device setting. Neutrals and greens are defined as scales that flip in dark mode, so the same classes stay readable in both themes. I checked key text and background pairs against WCAG AA contrast in both.
- An **animated theme switch**: the new theme spreads across the page in a circle from the toggle (View Transitions API) while the sun morphs into a moon. People who prefer reduced motion get an instant switch.
- An **installable PWA** with app icons, shortcuts and an offline page. The service worker is deliberately small: pages always come from the network because they're personal, and only build files and icons are cached.

![Switching between light and dark mode](screenshots/theme-switch.gif)

## 9. Helping people actually use up their food

The point of Leftovr is less food in the bin, so I added **"use it up" alerts**:

- Pantry items get use-by dates, filled in from a shelf-life table (chicken 2 days, spinach 4, milk 7) and editable. The AI's guess is only used for items the table doesn't know.
- The pantry sorts by urgency with badges like "Use today", and the dashboard names what to cook soon.
- "What can I cook?" ranks recipes that use expiring items first and leaves out anything past its date.

Two constraints shaped this. It had to stay **one AI call per run**, so the Free plan's limit didn't quietly get more expensive. And the AI's "uses up" list is **checked against the real pantry**, so the model can't claim a recipe uses something you don't have.

![Pantry with use-it-up alerts](screenshots/pantry.webp)

## 10. A performance pass

With the features in place, I measured where time was going (Lighthouse and a local production build):

- **Signed-in pages called Clerk's API on every request**, about 170 ms each time. Now the session is read locally and Clerk is only called on a user's first visit. Server response time on signed-in pages dropped from about 250 ms to 30 to 50 ms locally.
- **The PDF library was in every recipe page's bundle**, and the PDF was built on every view. Loading it only when someone goes to download cut the page's first-load JavaScript from 810 KB to 314 KB (gzipped), and its mobile Lighthouse score went from 60-84 to 99-100.
- A layout shift on the recipe page (CLS up to 0.22) went to 0.001 by giving the loader and the recipe separate React keys.

## 11. The safety net

None of this would be safe to change without tests. Leftovr has **213 Vitest tests**. 88 of them run against a real Postgres database, because plan limits, parallel requests, refunds and "users can't touch each other's data" are exactly the things a mock would get wrong. GitHub Actions runs lint and the full suite, database tests included, on every push. Sentry watches production.

## What I learned

- **Free tiers have sharp edges.** Quotas, trials and "busy" models all fail differently. Design for the failure, not the happy path.
- **Know how your dependencies fail.** Arcjet failing open and Next.js hiding errors were both sensible defaults that broke my assumptions. Reading the dashboard and testing the production build found what reading the code didn't.
- **Enforce rules where you own the data.** Limits and Pro content belong on the server, in my database, not in a third-party service or a CSS blur.
- **Measure before and after.** Every speed claim here comes from a real measurement on a before-and-after build, not a guess.
- **Honesty is a feature.** Real numbers on the landing page, a test-mode note on checkout, and an acknowledgement of where the project started.

## How I built it

I worked with an AI coding assistant (Claude Code) as a pair programmer for much of this. I decided what to build and what to fix, made the product calls (like one shared Free limit for AI recipes, and keeping everything on free tiers), and reviewed and tested every change as a pull request before merging it. Every change is in the [repository history](https://github.com/RahulGarg-1929/leftovr/pulls?q=is%3Apr+is%3Amerged).

---

Try it at **[leftovr.me](https://leftovr.me)**, or read the code on [GitHub](https://github.com/RahulGarg-1929/leftovr).

<sub>Timings were measured on local production builds and real scans during busy periods. AI response times depend on how busy Google's free models are, so yours may differ.</sub>
