"use server";

import { unstable_cache } from "next/cache";
import { cuisineSlug } from "@/lib/data";

const MEALDB_BASE = "https://www.themealdb.com/api/json/v1/1";
const DAY = 86400;

// Every action returns { success: true, ... } or { success: false, error }
// with empty lists, so a TheMealDB outage doesn't crash the page.

async function fetchMealDb(path, revalidate) {
  const response = await fetch(`${MEALDB_BASE}${path}`, { next: { revalidate } });
  if (!response.ok) {
    throw new Error(`TheMealDB ${path} returned ${response.status}`);
  }
  return response.json();
}

// Meals filed under an area. TheMealDB files most meals under the country
// ("India") rather than the cuisine name it lists ("Indian").
async function fetchMealsForArea(area) {
  for (const name of [area.strCountry, area.strArea]) {
    if (!name) continue;
    const data = await fetchMealDb(`/filter.php?a=${encodeURIComponent(name)}`, DAY);
    if (Array.isArray(data.meals) && data.meals.length > 0) return data.meals;
  }
  return [];
}

// All areas TheMealDB lists, without duplicates
async function fetchAreaList() {
  const data = await fetchMealDb("/list.php?a=list", 7 * DAY);
  return [...new Map((data.meals || []).map((a) => [a.strArea, a])).values()];
}

// TheMealDB lists ~200 cuisines but most have no meals, so keep only the ones
// that do. This takes ~200 requests, so the result is cached for a day.
const getAreasWithMeals = unstable_cache(
  async () => {
    const areas = await fetchAreaList();
    const withMeals = [];
    for (let i = 0; i < areas.length; i += 20) {
      const batch = areas.slice(i, i + 20);
      const counts = await Promise.all(
        batch.map((area) =>
          fetchMealsForArea(area)
            .catch(() => fetchMealsForArea(area)) // one retry for network blips
            .then((meals) => meals.length)
            .catch(() => 0)
        )
      );
      batch.forEach((area, j) => counts[j] > 0 && withMeals.push(area));
    }
    if (withMeals.length === 0) throw new Error("No cuisines with meals found");
    return withMeals;
  },
  ["mealdb-areas-with-meals-v1"],
  { revalidate: DAY }
);

// Get random recipe of the day
export async function getRecipeOfTheDay() {
  try {
    const data = await fetchMealDb("/random.php", DAY);
    return { success: true, recipe: data.meals?.[0] ?? null };
  } catch (error) {
    console.error("Error fetching recipe of the day:", error);
    return { success: false, error: "Failed to load recipe of the day", recipe: null };
  }
}

// Get all categories
export async function getCategories() {
  try {
    const data = await fetchMealDb("/list.php?c=list", 7 * DAY);
    return { success: true, categories: data.meals || [] };
  } catch (error) {
    console.error("Error fetching categories:", error);
    return { success: false, error: "Failed to load categories", categories: [] };
  }
}

// Get the cuisines that have meals
export async function getAreas() {
  try {
    return { success: true, areas: await getAreasWithMeals() };
  } catch (error) {
    console.error("Error fetching areas:", error);
    return { success: false, error: "Failed to load cuisines", areas: [] };
  }
}

// Get meals by category
export async function getMealsByCategory(category) {
  try {
    const data = await fetchMealDb(`/filter.php?c=${encodeURIComponent(category)}`, DAY);
    return { success: true, meals: data.meals || [], category };
  } catch (error) {
    console.error("Error fetching meals by category:", error);
    return { success: false, error: "Failed to load recipes", meals: [], category };
  }
}

// Get meals by cuisine. Accepts the cuisine's URL slug ("saudi-arabian") or name.
export async function getMealsByArea(slugOrName) {
  try {
    const slug = cuisineSlug(slugOrName);
    const areas = await fetchAreaList();
    const area = areas.find((a) => cuisineSlug(a.strArea) === slug) ?? {
      strArea: String(slugOrName),
    };
    return { success: true, meals: await fetchMealsForArea(area), area: area.strArea };
  } catch (error) {
    console.error("Error fetching meals by area:", error);
    return { success: false, error: "Failed to load recipes", meals: [], area: slugOrName };
  }
}
