import { describe, expect, it } from "vitest";
import { cuisineSlug, getCategoryEmoji, getCountryFlag, FEATURES, SITE_STATS } from "@/lib/data";
import { USAGE_LIMITS } from "@/lib/usage";

describe("cuisineSlug", () => {
  it.each([
    ["Indian", "indian"],
    ["Saudi Arabian", "saudi-arabian"],
    ["Antiguan, Barbudan", "antiguan-barbudan"],
    ["Guinea-Bissauan", "guinea-bissauan"],
    ["saudi-arabian", "saudi-arabian"],
  ])("%s -> %s", (name, slug) => {
    expect(cuisineSlug(name)).toBe(slug);
  });
});

describe("emoji helpers", () => {
  it("has an emoji for known categories and a fallback", () => {
    expect(getCategoryEmoji("Dessert")).toBe("🍰");
    expect(getCategoryEmoji("Something New")).toBe("🍽️");
  });
  it("has a flag for known cuisines and a fallback", () => {
    expect(getCountryFlag("Italian")).toBe("🍕");
    expect(getCountryFlag("Atlantean")).toBe("🌍");
  });
});

describe("landing page copy matches the plan limits", () => {
  it("Free plan limits", () => {
    const scans = USAGE_LIMITS.pantry_scan.free.max;
    const aiRecipes = USAGE_LIMITS.ai_recipes.free.max;
    expect(SITE_STATS.find((s) => s.label === "Free Scans").val).toBe(`${scans}/mo`);
    expect(SITE_STATS.find((s) => s.label === "Free AI Recipes").val).toBe(`${aiRecipes}/mo`);
    expect(FEATURES.find((f) => f.title === "Scan Your Pantry").limit).toMatch(new RegExp(`^${scans} `));
    expect(FEATURES.find((f) => f.title === "AI Chef Suggestions").limit).toMatch(new RegExp(`^${aiRecipes} `));
  });

  it("makes no claims the app can't back up", () => {
    const copy = JSON.stringify({ SITE_STATS, FEATURES });
    expect(copy).not.toMatch(/rating|1M\+|saves\/mo|share with/i);
  });
});
