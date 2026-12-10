"use server";

import { checkUser } from "@/lib/checkUser";
import { consumeUsage, refundUsage } from "@/lib/usage";
import { generateText } from "@/lib/gemini";
import { isMealDbMeal } from "@/lib/mealdb";
import { UserError, actionError, reportBadAiAnswer } from "@/lib/errors";
import {
  RECIPE_CATEGORIES,
  RECIPE_CUISINES,
  lockProContent,
  normalizeTitle,
  parseAiJson,
  parseId,
  pickAllowed,
  toInt,
} from "@/lib/recipe-helpers";
import {
  daysLeftLabel,
  expiryStatus,
  groupByUrgency,
  pickToday,
  rankUseItUp,
} from "@/lib/expiry";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, recipes, savedRecipes, pantryItems } from "@/lib/db";

const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;
const MAX_RECIPE_NAME_LENGTH = 100;

// Every action returns { success: true, ... } or { success: false, error }.
// See lib/errors.js for why they don't throw.

async function requireUser() {
  const user = await checkUser();
  if (!user) throw new UserError("Please sign in to continue.");
  return user;
}

// Find a recipe by title, ignoring upper/lower case
async function findRecipeByTitle(title) {
  const [recipe] = await db
    .select()
    .from(recipes)
    .where(sql`lower(${recipes.title}) = lower(${title})`)
    .limit(1);
  return recipe ?? null;
}

// Has this user bookmarked this recipe?
async function isRecipeSaved(userId, recipeId) {
  const [row] = await db
    .select({ id: savedRecipes.id })
    .from(savedRecipes)
    .where(and(eq(savedRecipes.userId, userId), eq(savedRecipes.recipeId, recipeId)))
    .limit(1);
  return Boolean(row);
}

// Helper function to fetch image from Unsplash
async function fetchRecipeImage(recipeName) {
  try {
    if (!UNSPLASH_ACCESS_KEY) {
      console.warn("⚠️ UNSPLASH_ACCESS_KEY not set, skipping image fetch");
      return "";
    }

    const searchQuery = `${recipeName}`;
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
        searchQuery
      )}&per_page=1&orientation=landscape`,
      {
        headers: {
          Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
        },
      }
    );

    if (!response.ok) {
      console.error("❌ Unsplash API error:", response.statusText);
      return "";
    }

    const data = await response.json();

    if (data.results && data.results.length > 0) {
      const photo = data.results[0];
      console.log("✅ Found Unsplash image:", photo.urls.regular);
      return photo.urls.regular;
    }

    console.log("ℹ️ No Unsplash image found for:", recipeName);
    return "";
  } catch (error) {
    console.error("❌ Error fetching Unsplash image:", error);
    return "";
  }
}

// The message shown when a user has used up their AI recipes
function aiRecipeLimitMessage(isPro, limit) {
  return isPro
    ? "You've reached today's AI recipe limit. Please try again tomorrow."
    : `You've used all ${limit} free AI recipes this month. Upgrade to Pro for unlimited AI recipes!`;
}

// Get or generate recipe details
export async function getOrGenerateRecipe(formData) {
  let usage;
  try {
    const user = await requireUser();

    const recipeName = String(formData.get("recipeName") ?? "").trim();
    if (!recipeName) {
      throw new UserError("Recipe name is required");
    }
    if (recipeName.length > MAX_RECIPE_NAME_LENGTH) {
      throw new UserError("That recipe name is too long. Please shorten it.");
    }

    // Normalize the title (e.g., "apple cake" → "Apple Cake")
    const normalizedTitle = normalizeTitle(recipeName);
    console.log("🔍 Searching for recipe:", normalizedTitle);

    const isPro = user.subscriptionTier === "pro";

    // Step 1: Check if recipe already exists in DB (case-insensitive search)
    const existingRecipe = await findRecipeByTitle(normalizedTitle);

    if (existingRecipe) {
      console.log("✅ Recipe found in database:", existingRecipe.id);

      return {
        success: true,
        recipe: isPro ? existingRecipe : lockProContent(existingRecipe),
        recipeId: existingRecipe.id,
        isSaved: await isRecipeSaved(user.id, existingRecipe.id),
        fromDatabase: true,
        isPro,
        message: "Recipe loaded from database",
      };
    }

    // Step 2: Recipe doesn't exist, generate with Gemini.
    // A new AI recipe counts towards the plan's AI recipe limit, except dishes
    // from Browse (TheMealDB), so browsing the dashboard never runs out.
    if (!(await isMealDbMeal(normalizedTitle))) {
      usage = await consumeUsage(user, "recipe_generation");
      if (!usage.allowed) {
        throw new UserError(aiRecipeLimitMessage(isPro, usage.limit), {
          limitReached: true,
          isPro,
        });
      }
    }

    console.log("🤖 Recipe not found, generating with Gemini...");

    const prompt = `
You are a professional chef and recipe expert. Generate a detailed recipe for: "${normalizedTitle}"

CRITICAL: The "title" field MUST be EXACTLY: "${normalizedTitle}" (no changes, no additions like "Classic" or "Easy")

Return ONLY a valid JSON object with this exact structure (no markdown, no explanations):
{
  "title": "${normalizedTitle}",
  "description": "Brief 2-3 sentence description of the dish",
  "category": "Must be ONE of these EXACT values: breakfast, lunch, dinner, snack, dessert",
  "cuisine": "Must be ONE of these EXACT values: italian, chinese, mexican, indian, american, thai, japanese, mediterranean, french, korean, vietnamese, spanish, greek, turkish, moroccan, brazilian, caribbean, middle-eastern, british, german, portuguese, other",
  "prepTime": "Time in minutes (number only)",
  "cookTime": "Time in minutes (number only)",
  "servings": "Number of servings (number only)",
  "ingredients": [
    {
      "item": "ingredient name",
      "amount": "quantity with unit",
      "category": "Protein|Vegetable|Spice|Dairy|Grain|Other"
    }
  ],
  "instructions": [
    {
      "step": 1,
      "title": "Brief step title",
      "instruction": "Detailed step instruction",
      "tip": "Optional cooking tip for this step"
    }
  ],
  "nutrition": {
    "calories": "calories per serving (number only, e.g. 450)",
    "protein": "grams",
    "carbs": "grams",
    "fat": "grams"
  },
  "tips": [
    "General cooking tip 1",
    "General cooking tip 2",
    "General cooking tip 3"
  ],
  "substitutions": [
    {
      "original": "ingredient name",
      "alternatives": ["substitute 1", "substitute 2"]
    }
  ]
}

IMPORTANT RULES FOR CATEGORY:
- Breakfast items (pancakes, eggs, cereal, etc.) → "breakfast"
- Main meals for midday (sandwiches, salads, pasta, etc.) → "lunch"
- Main meals for evening (heavier dishes, roasts, etc.) → "dinner"
- Light items between meals (chips, crackers, fruit, etc.) → "snack"
- Sweet treats (cakes, cookies, ice cream, etc.) → "dessert"

IMPORTANT RULES FOR CUISINE:
- Use lowercase only
- Pick the closest match from the allowed values
- If uncertain, use "other"

Guidelines:
- Make ingredients realistic and commonly available
- Instructions should be clear and beginner-friendly
- Include 6-10 detailed steps
- Provide practical cooking tips
- Estimate realistic cooking times
- Keep total instructions under 12 steps
`;

    // Look for a photo while the AI writes the recipe (never throws)
    const imageUrlPromise = fetchRecipeImage(normalizedTitle);

    const text = await generateText(prompt);

    // Parse JSON response
    let recipeData;
    try {
      recipeData = parseAiJson(text);
    } catch {
      reportBadAiAnswer("Failed to parse AI response", text);
      throw new UserError("Failed to generate recipe. Please try again.");
    }
    if (
      !recipeData ||
      !Array.isArray(recipeData.ingredients) ||
      !Array.isArray(recipeData.instructions) ||
      recipeData.instructions.length === 0
    ) {
      reportBadAiAnswer("AI returned an incomplete recipe", text);
      throw new UserError("Failed to generate recipe. Please try again.");
    }

    // FORCE the title to be our normalized version
    recipeData.title = normalizedTitle;

    // Keep category and cuisine to the allowed values
    const category = pickAllowed(recipeData.category, RECIPE_CATEGORIES, "dinner");
    const cuisine = pickAllowed(recipeData.cuisine, RECIPE_CUISINES, "other");

    // Step 3: The Unsplash photo, fetched alongside the AI call
    const imageUrl = await imageUrlPromise;

    // Step 4: Save generated recipe to database
    console.log(
      "📤 Saving new recipe to database with title:",
      normalizedTitle
    );

    const [createdRecipe] = await db
      .insert(recipes)
      .values({
        title: normalizedTitle,
        description: recipeData.description,
        cuisine,
        category,
        ingredients: recipeData.ingredients,
        instructions: recipeData.instructions,
        prepTime: toInt(recipeData.prepTime),
        cookTime: toInt(recipeData.cookTime),
        servings: toInt(recipeData.servings),
        nutrition: recipeData.nutrition,
        tips: recipeData.tips,
        substitutions: recipeData.substitutions,
        imageUrl: imageUrl || "",
        isPublic: true,
        authorId: user.id,
      })
      .onConflictDoNothing()
      .returning();

    // Someone else generated the same recipe at the same moment: use theirs
    if (!createdRecipe) {
      await refundUsage(usage);
      const recipe = await findRecipeByTitle(normalizedTitle);
      return {
        success: true,
        recipe: isPro ? recipe : lockProContent(recipe),
        recipeId: recipe.id,
        isSaved: await isRecipeSaved(user.id, recipe.id),
        fromDatabase: true,
        isPro,
        message: "Recipe loaded from database",
      };
    }

    console.log("✅ Recipe saved to database:", createdRecipe.id);

    return {
      success: true,
      recipe: isPro ? createdRecipe : lockProContent(createdRecipe),
      recipeId: createdRecipe.id,
      isSaved: false,
      fromDatabase: false,
      recommendationsLimit: isPro ? "unlimited" : 5,
      isPro,
      message: "Recipe generated and saved successfully!",
    };
  } catch (error) {
    await refundUsage(usage); // a failed recipe doesn't count towards the limit
    return actionError(error, "Failed to load recipe. Please try again.");
  }
}

// Save recipe to user's collection (bookmark)
export async function saveRecipeToCollection(formData) {
  try {
    const user = await requireUser();
    const recipeId = parseId(formData.get("recipeId"), "Recipe ID");

    const [recipe] = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.id, recipeId))
      .limit(1);
    if (!recipe) {
      throw new UserError("Recipe not found");
    }

    const [savedRecipe] = await db
      .insert(savedRecipes)
      .values({ userId: user.id, recipeId })
      .onConflictDoNothing()
      .returning();

    if (!savedRecipe) {
      return {
        success: true,
        alreadySaved: true,
        message: "Recipe is already in your collection",
      };
    }

    console.log("✅ Recipe saved to user collection:", savedRecipe.id);

    return {
      success: true,
      alreadySaved: false,
      savedRecipe,
      message: "Recipe saved to your collection!",
    };
  } catch (error) {
    return actionError(error, "Failed to save recipe. Please try again.");
  }
}

// Remove recipe from user's collection (unbookmark)
export async function removeRecipeFromCollection(formData) {
  try {
    const user = await requireUser();
    const recipeId = parseId(formData.get("recipeId"), "Recipe ID");

    const removed = await db
      .delete(savedRecipes)
      .where(
        and(eq(savedRecipes.userId, user.id), eq(savedRecipes.recipeId, recipeId))
      )
      .returning({ id: savedRecipes.id });

    if (removed.length === 0) {
      return {
        success: true,
        message: "Recipe was not in your collection",
      };
    }

    console.log("✅ Recipe removed from user collection");

    return {
      success: true,
      message: "Recipe removed from your collection",
    };
  } catch (error) {
    return actionError(error, "Failed to remove recipe. Please try again.");
  }
}

// Get recipes based on pantry ingredients
// `today` is the user's local date ("YYYY-MM-DD") so "expiring soon" matches
// their calendar; it is ignored if it is more than a day off the server's.
export async function getRecipesByPantryIngredients({ today: clientToday } = {}) {
  let usage;
  try {
    const user = await requireUser();

    // Get user's pantry items
    const items = await db
      .select({ name: pantryItems.name, expiresAt: pantryItems.expiresAt })
      .from(pantryItems)
      .where(eq(pantryItems.ownerId, user.id));

    if (items.length === 0) {
      return {
        success: false,
        emptyPantry: true,
        message: "Your pantry is empty. Add ingredients first!",
      };
    }

    // Food past its use-by date is left out of the suggestions; food that is
    // about to go off is used up first.
    const today = pickToday(clientToday);
    const { expired, expiringSoon } = groupByUrgency(items, today);
    const skippedExpired = expired.map((item) => item.name);
    const fresh = items.filter((item) => expiryStatus(item.expiresAt, today).status !== "expired");

    if (fresh.length === 0) {
      return {
        success: false,
        emptyPantry: true,
        allExpired: true,
        skippedExpired,
        message: "Everything in your pantry is past its use-by date.",
      };
    }

    // Enforce the plan's AI recipe limit (an empty pantry doesn't count)
    const isPro = user.subscriptionTier === "pro";
    usage = await consumeUsage(user, "pantry_suggestions");
    if (!usage.allowed) {
      throw new UserError(aiRecipeLimitMessage(isPro, usage.limit), {
        limitReached: true,
        isPro,
      });
    }

    const ingredients = fresh.map((item) => item.name).join(", ");
    const expiringNames = [...new Set(expiringSoon.map((item) => item.name))];

    console.log("🥘 Finding recipes for ingredients:", ingredients);

    const useItUp = expiringNames.length
      ? `
USE IT UP FIRST: these ingredients will go off soon (time left in brackets): ${expiringSoon
          .map((item) => `${item.name} (${daysLeftLabel(item.daysLeft)})`)
          .join(", ")}.
Prefer recipes that use as many of them as possible, most urgent first, so no food is wasted.
`
      : "";

    const prompt = `
You are a professional chef. Given these available ingredients: ${ingredients}
${useItUp}
Suggest 5 recipes that can be made primarily with these ingredients. It's okay if the recipes need 1-2 common pantry staples (salt, pepper, oil, etc.) that aren't listed.

Return ONLY a valid JSON array (no markdown, no explanations):
[
  {
    "title": "Recipe name",
    "description": "Brief 1-2 sentence description",
    "matchPercentage": 85,
    "missingIngredients": ["ingredient1", "ingredient2"],
    "usesExpiring": ["ingredient1"],
    "category": "breakfast|lunch|dinner|snack|dessert",
    "cuisine": "italian|chinese|mexican|etc",
    "prepTime": 20,
    "cookTime": 30,
    "servings": 4
  }
]

Rules:
- matchPercentage should be 70-100% (how many listed ingredients are used)
- missingIngredients should be common items or optional additions
- usesExpiring lists which of the "use it up first" ingredients the recipe uses, spelled exactly as given (empty array if none)
- Sort by matchPercentage descending
- Make recipes realistic and delicious
`;

    const text = await generateText(prompt);

    let recipeSuggestions;
    try {
      recipeSuggestions = parseAiJson(text);
    } catch {
      recipeSuggestions = null;
    }
    if (Array.isArray(recipeSuggestions)) {
      recipeSuggestions = recipeSuggestions.filter((recipe) => recipe?.title);
    }
    if (!Array.isArray(recipeSuggestions) || recipeSuggestions.length === 0) {
      reportBadAiAnswer("Failed to parse AI response", text);
      throw new UserError(
        "Failed to generate recipe suggestions. Please try again."
      );
    }

    // Recipes that use up the most expiring food come first
    recipeSuggestions = rankUseItUp(recipeSuggestions, expiringNames);

    return {
      success: true,
      recipes: recipeSuggestions,
      ingredientsUsed: ingredients,
      expiringSoon: expiringSoon.map(({ name, daysLeft }) => ({ name, daysLeft })),
      skippedExpired,
      recommendationsLimit: isPro ? "unlimited" : 5,
      aiRecipesLeft: isPro ? null : Math.max(0, usage.limit - usage.used),
      message: `Found ${recipeSuggestions.length} recipes you can make!`,
    };
  } catch (error) {
    await refundUsage(usage); // a failed run doesn't count towards the limit
    return actionError(error, "Failed to get recipe suggestions. Please try again.");
  }
}

// Get user's saved recipes
export async function getSavedRecipes() {
  try {
    const user = await requireUser();

    // Fetch saved recipes, newest first
    const rows = await db
      .select({ recipe: recipes })
      .from(savedRecipes)
      .innerJoin(recipes, eq(savedRecipes.recipeId, recipes.id))
      .where(eq(savedRecipes.userId, user.id))
      .orderBy(desc(savedRecipes.savedAt), desc(savedRecipes.id));

    const savedList = rows.map((row) => row.recipe);

    return {
      success: true,
      recipes: savedList,
      count: savedList.length,
    };
  } catch (error) {
    return actionError(error, "Failed to load saved recipes. Please refresh the page.");
  }
}
