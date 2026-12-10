// New-user helpers: the "Try a sample pantry" demo and the dashboard's
// "Get started" checklist. Pure functions (no database, no React).

import { addDays } from "@/lib/expiry";

// A small, realistic fridge. A few items are close to their use-by date on
// purpose, so the demo shows the "Use it up" alerts and "Uses up" tags.
// `days` is how many days from today the item stays good (null = no date).
export const SAMPLE_PANTRY = [
  { name: "Spinach", quantity: "1 bag", days: 1 },
  { name: "Chicken thighs", quantity: "4 pieces", days: 2 },
  { name: "Tomatoes", quantity: "4", days: 3 },
  { name: "Eggs", quantity: "6", days: 12 },
  { name: "Lemon", quantity: "2", days: 15 },
  { name: "Cheddar cheese", quantity: "200 g", days: 18 },
  { name: "Onions", quantity: "3", days: 25 },
  { name: "Garlic", quantity: "1 bulb", days: 50 },
  { name: "Rice", quantity: "1 kg", days: null },
  { name: "Spaghetti", quantity: "500 g", days: null },
];

// Rows to insert for a user's sample pantry, dated from `today` ("YYYY-MM-DD")
export function buildSamplePantry(today) {
  return SAMPLE_PANTRY.map(({ name, quantity, days }) => ({
    name,
    quantity,
    expiresAt: days === null ? null : addDays(today, days),
    isSample: true,
  }));
}

// The three first steps every new user should take, in order
export const ONBOARDING_STEPS = [
  {
    id: "pantry",
    title: "Stock your pantry",
    description: "Snap a photo of your fridge, type in a few items, or try our sample pantry.",
    href: "/pantry",
    cta: "Add food",
  },
  {
    id: "ideas",
    title: "Get recipe ideas",
    description: "See what you can cook with what you have. Food that's about to go off comes first.",
    href: "/pantry/recipes",
    cta: "Find recipes",
  },
  {
    id: "saved",
    title: "Save a favourite",
    description: "Open any recipe and tap Save to keep it in My Recipes.",
    href: "/pantry/recipes",
    cta: "Pick a recipe",
  },
];

// Turns { pantry, ideas, saved } booleans into the checklist the dashboard
// shows: each step with `done`, the first unfinished one marked `current`.
export function onboardingChecklist(progress = {}) {
  let currentFound = false;
  const steps = ONBOARDING_STEPS.map((step) => {
    const done = Boolean(progress[step.id]);
    const current = !done && !currentFound;
    if (current) currentFound = true;
    return { ...step, done, current };
  });
  const doneCount = steps.filter((step) => step.done).length;
  return { steps, doneCount, total: steps.length, complete: doneCount === steps.length };
}

// Cookies the checklist uses (read on the server, so it never flashes)
export const CHECKLIST_HIDDEN_COOKIE = "lo_getting_started_hidden";
export const CHECKLIST_DONE_SEEN_COOKIE = "lo_getting_started_done";
