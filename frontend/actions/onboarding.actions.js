"use server";

import { and, count, eq } from "drizzle-orm";
import { checkUser } from "@/lib/checkUser";
import { UserError, actionError } from "@/lib/errors";
import { pickToday } from "@/lib/expiry";
import { buildSamplePantry } from "@/lib/onboarding";
import { db, pantryItems, savedRecipes, usageEvents } from "@/lib/db";

// Every action returns { success: true, ... } or { success: false, error }.
// See lib/errors.js for why they don't throw.

async function requireUser() {
  const user = await checkUser();
  if (!user) throw new UserError("Please sign in to continue.");
  return user;
}

// Fills the pantry with a realistic sample fridge so new users can see what
// Leftovr does without a photo. Only a database insert: no AI is used, so it
// doesn't count towards any plan limit. Adding it twice does nothing.
export async function addSamplePantry({ today: clientToday } = {}) {
  try {
    const user = await requireUser();

    const [{ existing }] = await db
      .select({ existing: count() })
      .from(pantryItems)
      .where(and(eq(pantryItems.ownerId, user.id), eq(pantryItems.isSample, true)));
    if (existing > 0) {
      return { success: true, added: 0, message: "Your sample pantry is already here." };
    }

    const rows = buildSamplePantry(pickToday(clientToday)).map((row) => ({
      ...row,
      imageUrl: "",
      ownerId: user.id,
    }));
    const saved = await db.insert(pantryItems).values(rows).returning({ id: pantryItems.id });

    return {
      success: true,
      added: saved.length,
      message: `Added ${saved.length} sample items to your pantry.`,
    };
  } catch (error) {
    return actionError(error, "Couldn't add the sample pantry. Please try again.");
  }
}

// Removes every sample item, leaving the user's own food alone
export async function removeSamplePantry() {
  try {
    const user = await requireUser();
    const removed = await db
      .delete(pantryItems)
      .where(and(eq(pantryItems.ownerId, user.id), eq(pantryItems.isSample, true)))
      .returning({ id: pantryItems.id });
    return {
      success: true,
      removed: removed.length,
      message: removed.length ? "Sample items removed." : "There were no sample items to remove.",
    };
  } catch (error) {
    return actionError(error, "Couldn't remove the sample items. Please try again.");
  }
}

// Which "Get started" steps the user has done: { pantry, ideas, saved }.
// Three small counts, run in parallel, for the dashboard checklist.
export async function getOnboardingProgress() {
  try {
    const user = await requireUser();
    const [[pantry], [ideas], [saved]] = await Promise.all([
      db.select({ n: count() }).from(pantryItems).where(eq(pantryItems.ownerId, user.id)),
      db
        .select({ n: count() })
        .from(usageEvents)
        .where(and(eq(usageEvents.userId, user.id), eq(usageEvents.kind, "pantry_suggestions"))),
      db.select({ n: count() }).from(savedRecipes).where(eq(savedRecipes.userId, user.id)),
    ]);
    return {
      success: true,
      progress: { pantry: pantry.n > 0, ideas: ideas.n > 0, saved: saved.n > 0 },
    };
  } catch (error) {
    return actionError(error, "Couldn't load your progress.");
  }
}
