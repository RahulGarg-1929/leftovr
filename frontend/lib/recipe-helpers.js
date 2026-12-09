// Small helpers shared by the recipe and pantry server actions.
import { UserError } from "@/lib/errors";

export const RECIPE_CATEGORIES = ["breakfast", "lunch", "dinner", "snack", "dessert"];

export const RECIPE_CUISINES = [
  "italian",
  "chinese",
  "mexican",
  "indian",
  "american",
  "thai",
  "japanese",
  "mediterranean",
  "french",
  "korean",
  "vietnamese",
  "spanish",
  "greek",
  "turkish",
  "moroccan",
  "brazilian",
  "caribbean",
  "middle-eastern",
  "british",
  "german",
  "portuguese",
  "other",
];

// "  apple   CAKE " -> "Apple Cake"
export function normalizeTitle(title) {
  return String(title)
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// Parses a positive whole-number id coming from the browser
export function parseId(value, label = "ID") {
  const id = Number(value);
  if (value === null || value === "" || !Number.isInteger(id) || id <= 0) {
    throw new UserError(`${label} is required`);
  }
  return id;
}

// Parses JSON from an AI answer, which is sometimes wrapped in ```json fences
export function parseAiJson(text) {
  const clean = String(text)
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
  return JSON.parse(clean);
}

// Keeps a value only if it is one of the allowed options (case-insensitive)
export function pickAllowed(value, allowed, fallback) {
  const lower = typeof value === "string" ? value.trim().toLowerCase() : "";
  return allowed.includes(lower) ? lower : fallback;
}

// "25 minutes" -> 25, "abc" -> null
export function toInt(value) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
}

// AI sometimes returns calories as a sentence ("About 450-550 kcal per serving"):
// keep just the number or range
export function formatCalories(value) {
  const match = String(value).match(/\d[\d,.]*(\s*[-–]\s*\d[\d,.]*)?/);
  return match ? match[0].replace(/\s+/g, "") : value;
}

// Free users see nutrition, chef tips and substitutions blurred behind an
// upgrade prompt. Send placeholders instead of the real content, so it can't
// be read from the page source or the PDF download.
export function lockProContent(recipe) {
  if (!recipe) return recipe;
  return {
    ...recipe,
    nutrition: recipe.nutrition
      ? { calories: "000", protein: "00g", carbs: "00g", fat: "00g" }
      : null,
    tips: Array.isArray(recipe.tips)
      ? recipe.tips.map(() => "Upgrade to Pro to unlock this chef's tip.")
      : [],
    substitutions: Array.isArray(recipe.substitutions)
      ? recipe.substitutions.map((sub) => ({
          original: sub?.original ?? "Ingredient",
          alternatives: ["Pro only", "Pro only"],
        }))
      : [],
  };
}
