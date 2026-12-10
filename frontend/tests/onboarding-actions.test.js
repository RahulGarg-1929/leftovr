import { beforeEach, describe, expect, it, vi } from "vitest";

// Signed-in user is faked; the database is real
const auth = vi.hoisted(() => ({ user: null }));
vi.mock("@/lib/checkUser", () => ({ checkUser: async () => auth.user }));

import { eq } from "drizzle-orm";
import { db, pantryItems, recipes, savedRecipes, usageEvents } from "@/lib/db";
import { addSamplePantry, getOnboardingProgress, removeSamplePantry } from "@/actions/onboarding.actions";
import { getPantryItems } from "@/actions/pantry.actions";
import { SAMPLE_PANTRY } from "@/lib/onboarding";
import { createUser, hasDb, resetDb } from "./helpers";

const today = new Date().toISOString().slice(0, 10);
const itemsOf = (user) => db.select().from(pantryItems).where(eq(pantryItems.ownerId, user.id));

describe.skipIf(!hasDb)("onboarding actions", () => {
  let user;
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await resetDb();
    user = auth.user = await createUser("free");
  });

  it.each([
    ["addSamplePantry", () => addSamplePantry({ today })],
    ["removeSamplePantry", () => removeSamplePantry()],
    ["getOnboardingProgress", () => getOnboardingProgress()],
  ])("%s asks to sign in", async (_, call) => {
    auth.user = null;
    expect(await call()).toEqual({ success: false, error: "Please sign in to continue." });
  });

  describe("sample pantry", () => {
    it("adds the sample items to the user's pantry, marked as samples", async () => {
      const result = await addSamplePantry({ today });
      expect(result).toMatchObject({ success: true, added: SAMPLE_PANTRY.length });
      const items = await itemsOf(user);
      expect(items).toHaveLength(SAMPLE_PANTRY.length);
      expect(items.every((item) => item.isSample)).toBe(true);
      expect(items.find((item) => item.name === "Spinach").expiresAt).not.toBeNull();
    });

    it("uses no AI and doesn't count towards any limit", async () => {
      await addSamplePantry({ today });
      expect(await db.select().from(usageEvents)).toEqual([]);
      const { usage } = await getPantryItems();
      expect(usage).toEqual({
        pantry_scan: { used: 0, limit: 10, left: 10 },
        ai_recipes: { used: 0, limit: 5, left: 5 },
      });
    });

    it("does nothing the second time", async () => {
      await addSamplePantry({ today });
      expect(await addSamplePantry({ today })).toMatchObject({ success: true, added: 0 });
      expect(await itemsOf(user)).toHaveLength(SAMPLE_PANTRY.length);
    });

    it("removes only sample items, keeping the user's own food", async () => {
      await db.insert(pantryItems).values({ name: "My own eggs", quantity: "6", ownerId: user.id });
      await addSamplePantry({ today });
      expect(await removeSamplePantry()).toMatchObject({ success: true, removed: SAMPLE_PANTRY.length });
      expect((await itemsOf(user)).map((item) => item.name)).toEqual(["My own eggs"]);
    });

    it("never touches another user's pantry", async () => {
      const other = await createUser("free", "other");
      auth.user = other;
      await addSamplePantry({ today });
      auth.user = user;
      expect(await removeSamplePantry()).toMatchObject({ success: true, removed: 0 });
      expect(await itemsOf(other)).toHaveLength(SAMPLE_PANTRY.length);
    });
  });

  describe("getOnboardingProgress", () => {
    it("is all false for a new user", async () => {
      expect(await getOnboardingProgress()).toEqual({
        success: true,
        progress: { pantry: false, ideas: false, saved: false },
      });
    });

    it("ticks each step off from the user's own activity", async () => {
      await addSamplePantry({ today });
      expect((await getOnboardingProgress()).progress).toEqual({ pantry: true, ideas: false, saved: false });

      await db.insert(usageEvents).values({ userId: user.id, kind: "pantry_suggestions" });
      expect((await getOnboardingProgress()).progress).toMatchObject({ ideas: true, saved: false });

      const [recipe] = await db
        .insert(recipes)
        .values({ title: "Spinach omelette", ingredients: [], instructions: [] })
        .returning();
      await db.insert(savedRecipes).values({ userId: user.id, recipeId: recipe.id });
      expect((await getOnboardingProgress()).progress).toEqual({ pantry: true, ideas: true, saved: true });
    });

    it("doesn't count a photo scan or a How to Cook recipe as 'recipe ideas'", async () => {
      await db.insert(usageEvents).values([
        { userId: user.id, kind: "pantry_scan" },
        { userId: user.id, kind: "recipe_generation" },
      ]);
      expect((await getOnboardingProgress()).progress.ideas).toBe(false);
    });

    it("only looks at the signed-in user's activity", async () => {
      const other = await createUser("free", "other");
      await db.insert(pantryItems).values({ name: "Eggs", quantity: "6", ownerId: other.id });
      await db.insert(usageEvents).values({ userId: other.id, kind: "pantry_suggestions" });
      expect((await getOnboardingProgress()).progress).toEqual({ pantry: false, ideas: false, saved: false });
    });
  });
});
