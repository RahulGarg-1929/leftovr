import { describe, expect, it } from "vitest";
import {
  formatCalories,
  lockProContent,
  normalizeTitle,
  parseAiJson,
  parseId,
  pickAllowed,
  RECIPE_CATEGORIES,
  toInt,
} from "@/lib/recipe-helpers";
import { UserError } from "@/lib/errors";

describe("normalizeTitle", () => {
  it("capitalizes each word", () => {
    expect(normalizeTitle("apple cake")).toBe("Apple Cake");
    expect(normalizeTitle("CHICKEN tikka MASALA")).toBe("Chicken Tikka Masala");
  });
  it("trims and collapses extra spaces", () => {
    expect(normalizeTitle("  apple    cake ")).toBe("Apple Cake");
  });
  it("gives the same title for different casing, so recipes aren't duplicated", () => {
    expect(normalizeTitle("pad thai")).toBe(normalizeTitle("PAD THAI"));
  });
});

describe("parseId", () => {
  it("accepts positive whole numbers, as numbers or strings", () => {
    expect(parseId("42")).toBe(42);
    expect(parseId(7)).toBe(7);
  });
  it.each([null, "", "0", "-3", "1.5", "abc", undefined])("rejects %s", (value) => {
    expect(() => parseId(value, "Item ID")).toThrow(UserError);
    expect(() => parseId(value, "Item ID")).toThrow("Item ID is required");
  });
});

describe("parseAiJson", () => {
  it("parses plain JSON", () => {
    expect(parseAiJson('[{"name":"Egg"}]')).toEqual([{ name: "Egg" }]);
  });
  it("strips ```json fences", () => {
    expect(parseAiJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseAiJson('```\n[1,2]\n```')).toEqual([1, 2]);
  });
  it("throws on text that isn't JSON", () => {
    expect(() => parseAiJson("Sorry, I can't help with that")).toThrow();
  });
});

describe("pickAllowed", () => {
  it("keeps allowed values, case-insensitively", () => {
    expect(pickAllowed("Dessert", RECIPE_CATEGORIES, "dinner")).toBe("dessert");
    expect(pickAllowed(" lunch ", RECIPE_CATEGORIES, "dinner")).toBe("lunch");
  });
  it("falls back for unknown or missing values", () => {
    expect(pickAllowed("brunch", RECIPE_CATEGORIES, "dinner")).toBe("dinner");
    expect(pickAllowed(undefined, RECIPE_CATEGORIES, "dinner")).toBe("dinner");
    expect(pickAllowed(5, RECIPE_CATEGORIES, "dinner")).toBe("dinner");
  });
});

describe("toInt", () => {
  it("reads leading numbers", () => {
    expect(toInt("25")).toBe(25);
    expect(toInt("25 minutes")).toBe(25);
    expect(toInt(4)).toBe(4);
  });
  it("returns null when there's no number", () => {
    expect(toInt("about half an hour")).toBeNull();
    expect(toInt(undefined)).toBeNull();
  });
});

describe("formatCalories", () => {
  it("keeps just the number or range", () => {
    expect(formatCalories("450")).toBe("450");
    expect(formatCalories(450)).toBe("450");
    expect(formatCalories("About 450-550 kcal per serving")).toBe("450-550");
    expect(formatCalories("approx 1,200 kcal")).toBe("1,200");
  });
  it("leaves text without numbers alone", () => {
    expect(formatCalories("unknown")).toBe("unknown");
  });
});

describe("lockProContent", () => {
  const recipe = {
    title: "Caesar Salad",
    ingredients: [{ item: "Lettuce" }],
    nutrition: { calories: "350", protein: "12g", carbs: "10g", fat: "28g" },
    tips: ["Use cold lettuce", "Make your own croutons"],
    substitutions: [{ original: "Anchovies", alternatives: ["Capers", "Miso"] }],
  };

  it("replaces nutrition, tips and substitutions with placeholders", () => {
    const locked = lockProContent(recipe);
    const text = JSON.stringify(locked);
    for (const secret of ["350", "12g", "cold lettuce", "croutons", "Capers", "Miso"]) {
      expect(text).not.toContain(secret);
    }
    // Same shape, so the blurred sections still render
    expect(locked.tips).toHaveLength(2);
    expect(locked.substitutions).toHaveLength(1);
    expect(Object.keys(locked.nutrition)).toEqual(["calories", "protein", "carbs", "fat"]);
  });

  it("keeps the free content", () => {
    const locked = lockProContent(recipe);
    expect(locked.title).toBe("Caesar Salad");
    expect(locked.ingredients).toEqual(recipe.ingredients);
  });

  it("doesn't change the original recipe", () => {
    lockProContent(recipe);
    expect(recipe.tips[0]).toBe("Use cold lettuce");
  });

  it("handles recipes without Pro content", () => {
    expect(lockProContent({ title: "X" })).toEqual({
      title: "X",
      nutrition: null,
      tips: [],
      substitutions: [],
    });
    expect(lockProContent(null)).toBeNull();
  });
});
