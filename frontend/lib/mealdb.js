// Is this dish one of TheMealDB's recipes (shown under Browse on the dashboard)?
// Compares names ignoring case and extra spaces. Returns false if TheMealDB
// can't be reached.
export async function isMealDbMeal(name) {
  const clean = (value) => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  try {
    const response = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(name)}`,
      { next: { revalidate: 86400 } }
    );
    if (!response.ok) return false;
    const data = await response.json();
    return (data.meals || []).some((meal) => clean(meal.strMeal) === clean(name));
  } catch {
    return false;
  }
}
