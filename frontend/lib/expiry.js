// "Use it up" helpers: typical shelf lives, use-by dates and how urgent an
// item is. Pure functions (no database, no React), shared by the server
// actions and the pages.
//
// Dates are plain calendar days as "YYYY-MM-DD" strings (a Postgres `date`),
// so there are no time zones to trip over. "Today" is the user's own local
// day, worked out in the browser.

const DAY_MS = 24 * 60 * 60 * 1000;

// Items with this many days left (or fewer) count as "expiring soon"
export const SOON_DAYS = 3;

// Longest shelf life we'll suggest or accept from the AI, in days
const MAX_SHELF_LIFE_DAYS = 365;

// Typical days an item stays good after you buy it, stored the usual way
// (fridge for fresh food). `null` means a long-life staple that needs no date.
// The first matching rule wins, so specific names come before general ones
// (e.g. "garlic powder" before "garlic", "green beans" before "beans").
const SHELF_LIFE_RULES = [
  // Long-life forms of anything, and staples whose names contain a fresh food
  // ("fish sauce", "peanut butter", "milk chocolate")
  [null, [
    "frozen", "canned", "tinned", "dried", "powder", "powdered", "flakes", "jar", "jarred",
    "pickle", "pickled", "ice cream", "sauce", "ketchup", "peanut butter", "chocolate",
    "stock cube", "bouillon", "vinegar",
  ]],
  // Leftovers
  [3, ["leftover", "leftovers", "cooked"]],
  // Fish and seafood
  [2, ["fish", "salmon", "tuna", "cod", "tilapia", "shrimp", "prawn", "crab", "mussel", "clam", "squid", "seafood"]],
  // Meat
  [2, ["mince", "minced", "ground beef", "ground pork", "ground turkey", "ground meat", "keema"]],
  [2, ["chicken", "turkey", "duck"]],
  [7, ["bacon"]],
  [5, ["ham", "salami", "pepperoni"]],
  [3, ["beef", "pork", "lamb", "mutton", "goat", "steak", "meat", "sausage"]],
  // Dairy and eggs
  [7, ["cottage cheese", "cream cheese", "ricotta", "mozzarella", "feta", "burrata", "mascarpone"]],
  [5, ["paneer", "tofu"]],
  [21, ["cheese", "cheddar", "parmesan", "gouda"]],
  [30, ["butter", "ghee", "margarine"]],
  [10, ["yogurt", "yoghurt", "curd", "dahi", "kefir"]],
  [7, ["milk", "cream", "buttermilk"]],
  [21, ["egg"]],
  // Bread
  [5, ["bread", "loaf", "bun", "bagel", "tortilla", "naan", "roti", "pita", "croissant", "baguette"]],
  // Herbs and leafy greens
  [5, ["coriander", "cilantro", "parsley", "basil", "mint", "dill", "herbs", "spring onion", "scallion", "green onion"]],
  [4, ["spinach", "lettuce", "salad", "rocket", "arugula", "kale", "greens", "bok choy", "methi"]],
  // Other vegetables
  [7, ["bell pepper", "capsicum", "green pepper", "red pepper", "yellow pepper", "jalapeno", "green chilli", "green chili"]],
  [5, ["green beans", "french beans", "mushroom", "broccoli", "cauliflower", "zucchini", "courgette", "eggplant", "aubergine", "brinjal"]],
  [4, ["asparagus", "sweetcorn", "corn on the cob", "peas", "bean sprouts", "sprouts"]],
  [3, ["okra", "bhindi"]],
  [7, ["tomato", "cucumber"]],
  [14, ["cabbage", "celery", "beetroot", "beet", "radish"]],
  [21, ["carrot", "ginger", "sweet potato"]],
  [30, ["potato", "onion", "shallot", "pumpkin", "squash"]],
  [60, ["garlic"]],
  // Fruit
  [3, ["raspberry", "raspberries"]],
  [4, ["berries", "strawberry", "strawberries", "blueberry", "blueberries", "avocado", "pineapple"]],
  [5, ["banana", "mango", "peach", "plum", "apricot", "papaya"]],
  [7, ["grape", "pear", "melon", "watermelon", "cherry", "cherries"]],
  [14, ["kiwi"]],
  [21, ["orange", "lemon", "lime", "grapefruit", "mandarin", "clementine"]],
  [30, ["apple"]],
  // Long-life staples
  [null, [
    "salt", "sugar", "flour", "atta", "maida", "rice", "pasta", "spaghetti", "noodle", "oats",
    "cereal", "lentil", "dal", "beans", "chickpea", "quinoa", "couscous", "semolina", "oil",
    "honey", "mustard", "jam", "nut",
    "almond", "cashew", "walnut", "peanut", "raisin", "black pepper", "peppercorn", "cumin",
    "turmeric", "paprika", "cinnamon", "spice", "masala", "baking soda", "yeast", "coffee",
    "tea", "cocoa",
  ]],
];

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// One regex per rule, matching whole words with an optional plural ending
const COMPILED_RULES = SHELF_LIFE_RULES.map(([days, words]) => ({
  days,
  regex: new RegExp(`\\b(?:${words.map(escapeRegExp).join("|")})(?:s|es)?\\b`),
}));

// Typical shelf life of an ingredient, in days.
// Returns a number, `null` for long-life staples (no date needed), or
// `undefined` when we don't recognise the item.
export function suggestShelfLifeDays(name) {
  const text = String(name ?? "").toLowerCase().trim();
  if (!text) return undefined;
  const rule = COMPILED_RULES.find(({ regex }) => regex.test(text));
  return rule ? rule.days : undefined;
}

// Cleans a shelf life the AI guessed: whole days between 1 and 365, or null
export function cleanShelfLifeDays(value) {
  if (value === null || value === undefined || value === "") return null;
  const days = Math.round(Number(value));
  if (!Number.isFinite(days) || days < 1) return null;
  return Math.min(days, MAX_SHELF_LIFE_DAYS);
}

// Our rules first; the AI's guess only for items the rules don't know
export function resolveShelfLifeDays(name, aiGuess) {
  const days = suggestShelfLifeDays(name);
  return days === undefined ? cleanShelfLifeDays(aiGuess) : days;
}

// --- Calendar days ---------------------------------------------------------

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// "YYYY-MM-DD" -> days since 1970-01-01, or NaN if it isn't a real date
function toDayNumber(date) {
  const match = DATE_PATTERN.exec(String(date ?? ""));
  if (!match) return NaN;
  const [, y, m, d] = match.map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return NaN;
  }
  return ms / DAY_MS;
}

function fromDayNumber(dayNumber) {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

export function isValidDate(date) {
  return Number.isFinite(toDayNumber(date));
}

// A Date's calendar day in the local time zone (the browser's, on the client)
export function localDateString(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date, days) {
  return fromDayNumber(toDayNumber(date) + days);
}

// Whole days from `today` until `date` (negative once it has passed)
export function daysBetween(today, date) {
  return toDayNumber(date) - toDayNumber(today);
}

// Default use-by date for a new item, or null when we have no suggestion
export function defaultExpiryDate(name, today, aiGuess) {
  const days = resolveShelfLifeDays(name, aiGuess);
  return days ? addDays(today, days) : null;
}

// Reads a use-by date from a form. Empty means "no date" (null).
// Returns "YYYY-MM-DD", null, or false when the value isn't a sensible date.
export function parseExpiryDate(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (!isValidDate(text)) return false;
  const year = Number(text.slice(0, 4));
  return year >= 2000 && year <= 2100 ? text : false;
}

// The server trusts the browser's "today" (it knows the user's time zone)
// only if it is within a day of the server's own date.
export function pickToday(clientToday, now = new Date()) {
  const serverToday = now.toISOString().slice(0, 10);
  if (isValidDate(clientToday) && Math.abs(daysBetween(serverToday, clientToday)) <= 1) {
    return clientToday;
  }
  return serverToday;
}

// --- How urgent is an item? ------------------------------------------------

const shortDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

// Status of a use-by date relative to today:
//   expired | today | soon | fresh | none
// with a short label for the pantry card.
export function expiryStatus(expiresAt, today) {
  if (!expiresAt || !isValidDate(expiresAt)) {
    return { status: "none", daysLeft: null, label: "No use-by date" };
  }
  const daysLeft = daysBetween(today, expiresAt);
  if (daysLeft < 0) {
    const ago = -daysLeft;
    return {
      status: "expired",
      daysLeft,
      label: ago === 1 ? "Expired yesterday" : `Expired ${ago} days ago`,
    };
  }
  if (daysLeft === 0) return { status: "today", daysLeft, label: "Use today" };
  if (daysLeft === 1) return { status: "soon", daysLeft, label: "Use by tomorrow" };
  if (daysLeft <= SOON_DAYS) return { status: "soon", daysLeft, label: `${daysLeft} days left` };
  return { status: "fresh", daysLeft, label: `Good until ${shortDate(expiresAt)}` };
}

// Short "how long" wording for lists and the AI prompt
export function daysLeftLabel(daysLeft) {
  if (daysLeft < 0) return "past its date";
  if (daysLeft === 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  return `${daysLeft} days`;
}

// Soonest use-by first; items without a date keep their order at the end
export function sortByExpiry(items, today) {
  return items
    .map((item, index) => ({ item, index, days: item.expiresAt ? daysBetween(today, item.expiresAt) : Infinity }))
    .sort((a, b) => a.days - b.days || a.index - b.index)
    .map(({ item }) => item);
}

// Splits a pantry into what needs using up, what is past its date, and the rest
export function groupByUrgency(items, today) {
  const expired = [];
  const expiringSoon = [];
  for (const item of sortByExpiry(items, today)) {
    const { status, daysLeft } = expiryStatus(item.expiresAt, today);
    if (status === "expired") expired.push({ ...item, daysLeft });
    else if (status === "today" || status === "soon") expiringSoon.push({ ...item, daysLeft });
  }
  return { expired, expiringSoon };
}

// --- Recipe suggestions ----------------------------------------------------

// Keeps only the "uses up" names the AI gave that really are expiring
// (spelled as in the pantry), then puts recipes that use up the most first.
export function rankUseItUp(recipes, expiringNames) {
  const byLower = new Map(expiringNames.map((name) => [name.toLowerCase().trim(), name]));
  return recipes
    .map((recipe, index) => {
      const claimed = Array.isArray(recipe.usesExpiring) ? recipe.usesExpiring : [];
      const usesExpiring = [
        ...new Set(claimed.map((name) => byLower.get(String(name).toLowerCase().trim())).filter(Boolean)),
      ];
      return { recipe: { ...recipe, usesExpiring }, index };
    })
    .sort(
      (a, b) =>
        b.recipe.usesExpiring.length - a.recipe.usesExpiring.length ||
        (Number(b.recipe.matchPercentage) || 0) - (Number(a.recipe.matchPercentage) || 0) ||
        a.index - b.index
    )
    .map(({ recipe }) => recipe);
}

// A short fingerprint of a pantry on a given day: the same food with the same
// dates gives the same string. The "What can I cook?" page keeps its last
// suggestions under it, so coming back doesn't spend another AI credit.
export function pantrySignature(items, today) {
  const parts = items
    .map((item) => `${String(item.name ?? "").trim().toLowerCase()}|${item.expiresAt ?? ""}`)
    .sort();
  return `${today}#${parts.join(";")}`;
}
