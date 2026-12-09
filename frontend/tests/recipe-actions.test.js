import { beforeEach, describe, expect, it, vi } from "vitest";

// Signed-in user and AI answers are faked; the database is real
const auth = vi.hoisted(() => ({ user: null }));
vi.mock("@/lib/checkUser", () => ({ checkUser: async () => auth.user }));
const ai = vi.hoisted(() => ({ generateText: vi.fn() }));
vi.mock("@/lib/gemini", () => ai);

import { db, pantryItems, recipes, usageEvents } from "@/lib/db";
import { UserError } from "@/lib/errors";
import {
  getOrGenerateRecipe,
  getRecipesByPantryIngredients,
  getSavedRecipes,
  removeRecipeFromCollection,
  saveRecipeToCollection,
} from "@/actions/recipe.actions";
import { createUser, form, hasDb, resetDb } from "./helpers";

const aiRecipe = (overrides = {}) =>
  JSON.stringify({
    title: "Classic Apple Cake",
    description: "A cake.",
    category: "Dessert",
    cuisine: "American",
    prepTime: "20",
    cookTime: "45 minutes",
    servings: 8,
    ingredients: [{ item: "Apples", amount: "3", category: "Other" }],
    instructions: [{ step: 1, title: "Bake", instruction: "Bake it." }],
    nutrition: { calories: "320", protein: "4g", carbs: "50g", fat: "12g" },
    tips: ["Use tart apples"],
    substitutions: [{ original: "Butter", alternatives: ["Oil"] }],
    ...overrides,
  });

const suggestions = JSON.stringify([
  { title: "Omelette", description: "Eggs.", matchPercentage: 90, missingIngredients: [] },
  { title: "Fried Rice", description: "Rice.", matchPercentage: 80, missingIngredients: ["soy sauce"] },
]);

describe.skipIf(!hasDb)("recipe actions", () => {
  let user;
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    ai.generateText.mockReset();
    await resetDb();
    user = auth.user = await createUser("free");
  });

  describe("getOrGenerateRecipe", () => {
    it("generates a new recipe with AI and stores it under a tidy title", async () => {
      ai.generateText.mockResolvedValue(aiRecipe());
      const result = await getOrGenerateRecipe(form({ recipeName: "  apple CAKE " }));
      expect(result).toMatchObject({ success: true, fromDatabase: false, isPro: false, isSaved: false });
      expect(result.recipe).toMatchObject({
        title: "Apple Cake", // the AI's "Classic Apple Cake" is ignored
        category: "dessert",
        cuisine: "american",
        prepTime: 20,
        cookTime: 45,
        servings: 8,
      });
      const rows = await db.select().from(recipes);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ title: "Apple Cake", authorId: user.id });
    });

    it("loads an existing recipe from the database without calling the AI", async () => {
      ai.generateText.mockResolvedValue(aiRecipe());
      await getOrGenerateRecipe(form({ recipeName: "Apple Cake" }));
      ai.generateText.mockClear();
      const again = await getOrGenerateRecipe(form({ recipeName: "APPLE cake" }));
      expect(again).toMatchObject({ success: true, fromDatabase: true });
      expect(ai.generateText).not.toHaveBeenCalled();
    });

    it("replaces unknown categories and cuisines with safe defaults", async () => {
      ai.generateText.mockResolvedValue(aiRecipe({ category: "brunch", cuisine: "martian" }));
      const { recipe } = await getOrGenerateRecipe(form({ recipeName: "Space Toast" }));
      expect(recipe).toMatchObject({ category: "dinner", cuisine: "other" });
    });

    it("hides Pro content (nutrition, tips, substitutions) from Free users", async () => {
      ai.generateText.mockResolvedValue(aiRecipe());
      const fresh = await getOrGenerateRecipe(form({ recipeName: "Apple Cake" }));
      const cached = await getOrGenerateRecipe(form({ recipeName: "Apple Cake" }));
      for (const { recipe } of [fresh, cached]) {
        const text = JSON.stringify(recipe);
        expect(text).not.toContain("tart apples");
        expect(text).not.toContain("320");
        expect(text).not.toContain('"Oil"');
        expect(recipe.tips).toHaveLength(1); // placeholders keep the layout
      }
    });

    it("shows Pro users the full recipe", async () => {
      auth.user = { ...user, subscriptionTier: "pro" };
      ai.generateText.mockResolvedValue(aiRecipe());
      const { recipe, isPro } = await getOrGenerateRecipe(form({ recipeName: "Apple Cake" }));
      expect(isPro).toBe(true);
      expect(recipe.tips).toEqual(["Use tart apples"]);
      expect(recipe.nutrition.calories).toBe("320");
    });

    it.each([
      ["no name", form({}), "Recipe name is required"],
      ["a very long name", form({ recipeName: "a".repeat(101) }), "That recipe name is too long. Please shorten it."],
    ])("rejects %s", async (_, data, message) => {
      expect(await getOrGenerateRecipe(data)).toEqual({ success: false, error: message });
      expect(ai.generateText).not.toHaveBeenCalled();
    });

    it.each([
      ["isn't JSON", "Here is your recipe!"],
      ["has no steps", aiRecipe({ instructions: [] })],
    ])("doesn't save a recipe when the AI answer %s", async (_, answer) => {
      ai.generateText.mockResolvedValue(answer);
      expect(await getOrGenerateRecipe(form({ recipeName: "Soup" }))).toEqual({
        success: false,
        error: "Failed to generate recipe. Please try again.",
      });
      expect(await db.select().from(recipes)).toEqual([]);
    });

    it("passes on the AI's 'busy' message", async () => {
      ai.generateText.mockRejectedValue(new UserError("Our AI is busy right now. Please try again in a minute."));
      expect((await getOrGenerateRecipe(form({ recipeName: "Soup" }))).error).toMatch(/busy/);
    });

    it("asks signed-out visitors to sign in", async () => {
      auth.user = null;
      expect(await getOrGenerateRecipe(form({ recipeName: "Soup" }))).toEqual({
        success: false,
        error: "Please sign in to continue.",
      });
    });
  });

  describe("saved recipes", () => {
    let recipeId;
    beforeEach(async () => {
      ai.generateText.mockResolvedValue(aiRecipe());
      ({ recipeId } = await getOrGenerateRecipe(form({ recipeName: "Apple Cake" })));
    });

    it("saves, lists, and removes a recipe", async () => {
      expect(await saveRecipeToCollection(form({ recipeId }))).toMatchObject({ success: true, alreadySaved: false });
      expect((await getOrGenerateRecipe(form({ recipeName: "Apple Cake" }))).isSaved).toBe(true);
      const saved = await getSavedRecipes();
      expect(saved).toMatchObject({ success: true, count: 1 });
      expect(saved.recipes[0].title).toBe("Apple Cake");
      expect(await removeRecipeFromCollection(form({ recipeId }))).toMatchObject({ success: true });
      expect((await getSavedRecipes()).count).toBe(0);
    });

    it("saving twice is harmless", async () => {
      await saveRecipeToCollection(form({ recipeId }));
      expect(await saveRecipeToCollection(form({ recipeId }))).toMatchObject({ success: true, alreadySaved: true });
      expect((await getSavedRecipes()).count).toBe(1);
    });

    it("removing a recipe that isn't saved is harmless", async () => {
      expect(await removeRecipeFromCollection(form({ recipeId }))).toMatchObject({
        success: true,
        message: "Recipe was not in your collection",
      });
    });

    it("rejects bad or unknown recipe ids", async () => {
      expect(await saveRecipeToCollection(form({ recipeId: "x" }))).toEqual({ success: false, error: "Recipe ID is required" });
      expect(await saveRecipeToCollection(form({ recipeId: 99999 }))).toEqual({ success: false, error: "Recipe not found" });
      expect(await removeRecipeFromCollection(form({}))).toEqual({ success: false, error: "Recipe ID is required" });
    });

    it("keeps each user's collection separate", async () => {
      await saveRecipeToCollection(form({ recipeId }));
      auth.user = await createUser("free", "other");
      expect((await getSavedRecipes()).count).toBe(0);
      await removeRecipeFromCollection(form({ recipeId }));
      auth.user = user;
      expect((await getSavedRecipes()).count).toBe(1);
    });
  });

  describe("getRecipesByPantryIngredients", () => {
    const fillPantry = (owner = user) =>
      db.insert(pantryItems).values([
        { name: "Eggs", quantity: "6", ownerId: owner.id },
        { name: "Rice", quantity: "1 cup", ownerId: owner.id },
      ]);
    const runs = async () => (await db.select().from(usageEvents)).length;

    it("doesn't call the AI or count a run when the pantry is empty", async () => {
      expect(await getRecipesByPantryIngredients()).toMatchObject({ success: false, emptyPantry: true });
      expect(ai.generateText).not.toHaveBeenCalled();
      expect(await runs()).toBe(0);
    });

    it("suggests recipes from the user's own pantry", async () => {
      await fillPantry();
      await fillPantry(await createUser("free", "neighbour"));
      ai.generateText.mockResolvedValue(suggestions);
      const result = await getRecipesByPantryIngredients();
      expect(result).toMatchObject({ success: true, ingredientsUsed: "Eggs, Rice", recommendationsLimit: 5 });
      expect(result.recipes.map((r) => r.title)).toEqual(["Omelette", "Fried Rice"]);
      expect(ai.generateText.mock.calls[0][0]).toContain("Eggs, Rice");
      expect(await runs()).toBe(1);
    });

    it("blocks a Free user's 6th run with an upgrade message", async () => {
      await fillPantry();
      await db.insert(usageEvents).values(Array.from({ length: 5 }, () => ({ userId: user.id, kind: "pantry_suggestions" })));
      const result = await getRecipesByPantryIngredients();
      expect(result).toMatchObject({ success: false, limitReached: true, isPro: false });
      expect(result.error).toMatch(/used all 5 free AI recipe suggestions.*Upgrade to Pro/);
      expect(ai.generateText).not.toHaveBeenCalled();
    });

    it("lets Pro users go past 5 runs", async () => {
      auth.user = { ...user, subscriptionTier: "pro" };
      await fillPantry();
      await db.insert(usageEvents).values(Array.from({ length: 5 }, () => ({ userId: user.id, kind: "pantry_suggestions" })));
      ai.generateText.mockResolvedValue(suggestions);
      expect(await getRecipesByPantryIngredients()).toMatchObject({ success: true, recommendationsLimit: "unlimited" });
    });

    it.each([
      ["the AI is busy", () => Promise.reject(new UserError("Our AI is busy right now. Please try again in a minute.")), /busy/],
      ["the answer isn't JSON", () => Promise.resolve("Try an omelette!"), /Failed to generate recipe suggestions/],
      ["the answer is an empty list", () => Promise.resolve("[]"), /Failed to generate recipe suggestions/],
    ])("when %s: shows a clear message and doesn't count the run", async (_, answer, message) => {
      await fillPantry();
      ai.generateText.mockImplementation(answer);
      const result = await getRecipesByPantryIngredients();
      expect(result.success).toBe(false);
      expect(result.error).toMatch(message);
      expect(result.limitReached).toBeUndefined();
      expect(await runs()).toBe(0);
    });
  });
});
