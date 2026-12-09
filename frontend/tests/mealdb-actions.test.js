import { beforeEach, describe, expect, it, vi } from "vitest";

// No caching in tests
vi.mock("next/cache", () => ({ unstable_cache: (fn) => fn }));

import {
  getAreas,
  getCategories,
  getMealsByArea,
  getMealsByCategory,
  getRecipeOfTheDay,
} from "@/actions/mealdb.actions";

// A tiny fake TheMealDB, shaped like the real one in Dec 2026: it lists
// cuisines by name ("Indian") but files most meals under the country ("India")
const AREAS = [
  { strArea: "Indian", strCountry: "India" },
  { strArea: "Italian", strCountry: "Italy" },
  { strArea: "Saudi Arabian", strCountry: "Saudi Arabia" },
  { strArea: "Afghan", strCountry: "Afghanistan" }, // no meals at all
  { strArea: "Italian", strCountry: "Italy" }, // listed twice
];
const MEALS = {
  India: [{ idMeal: "1", strMeal: "Dal" }],
  Italy: [{ idMeal: "2", strMeal: "Risotto" }],
  Italian: [{ idMeal: "2", strMeal: "Risotto" }],
  "Saudi Arabia": [{ idMeal: "3", strMeal: "Kabsa" }],
};

function fakeMealDb(url) {
  const { pathname, searchParams } = new URL(url);
  const json = (body) => Promise.resolve(new Response(JSON.stringify(body)));
  if (pathname.endsWith("/list.php") && searchParams.get("a") === "list") return json({ meals: AREAS });
  if (pathname.endsWith("/list.php") && searchParams.get("c") === "list") return json({ meals: [{ strCategory: "Beef" }] });
  if (pathname.endsWith("/random.php")) return json({ meals: [{ strMeal: "Dal" }] });
  if (pathname.endsWith("/filter.php") && searchParams.get("a")) return json({ meals: MEALS[searchParams.get("a")] ?? null });
  if (pathname.endsWith("/filter.php") && searchParams.get("c")) return json({ meals: searchParams.get("c") === "Beef" ? [{ strMeal: "Stew" }] : null });
  return Promise.resolve(new Response("not found", { status: 404 }));
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(fakeMealDb));
});

describe("getAreas", () => {
  it("lists only cuisines that have meals, once each", async () => {
    const { success, areas } = await getAreas();
    expect(success).toBe(true);
    expect(areas.map((a) => a.strArea)).toEqual(["Indian", "Italian", "Saudi Arabian"]);
  });

  it("returns an empty list instead of crashing when TheMealDB is down", async () => {
    fetch.mockImplementation(() => Promise.resolve(new Response("", { status: 500 })));
    expect(await getAreas()).toMatchObject({ success: false, areas: [] });
  });
});

describe("getMealsByArea", () => {
  it.each([
    ["Indian", "Indian", "Dal"], // meals filed under "India"
    ["Saudi-arabian", "Saudi Arabian", "Kabsa"], // slug as the cuisine page passes it
    ["italian", "Italian", "Risotto"],
  ])("%s -> %s meals", async (slug, name, meal) => {
    const result = await getMealsByArea(slug);
    expect(result).toMatchObject({ success: true, area: name });
    expect(result.meals[0].strMeal).toBe(meal);
  });

  it("returns no meals for a cuisine without any", async () => {
    expect(await getMealsByArea("afghan")).toMatchObject({ success: true, meals: [] });
    expect(await getMealsByArea("atlantean")).toMatchObject({ success: true, meals: [] });
  });
});

describe("other TheMealDB actions", () => {
  it("gets the recipe of the day", async () => {
    expect(await getRecipeOfTheDay()).toEqual({ success: true, recipe: { strMeal: "Dal" } });
  });

  it("gets categories and meals by category", async () => {
    expect((await getCategories()).categories).toEqual([{ strCategory: "Beef" }]);
    expect(await getMealsByCategory("Beef")).toMatchObject({ success: true, meals: [{ strMeal: "Stew" }] });
    expect(await getMealsByCategory("Nothing")).toMatchObject({ success: true, meals: [] });
  });

  it("fail softly when TheMealDB is down", async () => {
    fetch.mockImplementation(() => Promise.reject(new Error("network down")));
    expect(await getRecipeOfTheDay()).toMatchObject({ success: false, recipe: null });
    expect(await getCategories()).toMatchObject({ success: false, categories: [] });
    expect(await getMealsByCategory("Beef")).toMatchObject({ success: false, meals: [] });
    expect(await getMealsByArea("indian")).toMatchObject({ success: false, meals: [] });
  });
});
