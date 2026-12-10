"use server";

import { checkUser } from "@/lib/checkUser";
import { consumeUsage, getUsageSummary, refundUsage } from "@/lib/usage";
import { generateText } from "@/lib/gemini";
import { UserError, actionError, reportBadAiAnswer } from "@/lib/errors";
import { parseAiJson, parseId } from "@/lib/recipe-helpers";
import {
  SOON_DAYS,
  addDays,
  parseExpiryDate,
  pickToday,
  resolveShelfLifeDays,
} from "@/lib/expiry";
import { and, asc, desc, eq, isNotNull, lte } from "drizzle-orm";
import { db, pantryItems } from "@/lib/db";

// Photos are shrunk in the browser before upload; this is the hard cap
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

// Every action returns { success: true, ... } or { success: false, error }.
// See lib/errors.js for why they don't throw.

async function requireUser() {
  const user = await checkUser();
  if (!user) throw new UserError("Please sign in to continue.");
  return user;
}

// Reads the optional "use by" date from a form: "YYYY-MM-DD" or null
function readExpiryDate(formData) {
  const expiresAt = parseExpiryDate(formData.get("expiresAt"));
  if (expiresAt === false) throw new UserError("Please pick a valid use-by date.");
  return expiresAt;
}

// Scan image with Gemini Vision
export async function scanPantryImage(formData) {
  let usage;
  try {
    const user = await requireUser();

    const imageFile = formData.get("image");
    if (!imageFile || typeof imageFile === "string" || imageFile.size === 0) {
      throw new UserError("No image provided");
    }
    if (!imageFile.type?.startsWith("image/")) {
      throw new UserError("Please upload a photo (JPG, PNG or WebP).");
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
      throw new UserError("That photo is too large. Please use one under 4 MB.");
    }

    // Enforce the plan's scan limit
    const isPro = user.subscriptionTier === "pro";
    usage = await consumeUsage(user, "pantry_scan");
    if (!usage.allowed) {
      throw new UserError(
        isPro
          ? "You've reached today's scan limit. Please try again tomorrow."
          : `You've used all ${usage.limit} free scans this month. Upgrade to Pro for unlimited scans!`,
        { limitReached: true, isPro }
      );
    }

    // Convert image to base64
    const bytes = await imageFile.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64Image = buffer.toString("base64");

    const prompt = `
You are a professional chef and ingredient recognition expert. Analyze this image of a pantry/fridge and identify all visible food ingredients.

Return ONLY a valid JSON array with this exact structure (no markdown, no explanations):
[
  {
    "name": "ingredient name",
    "quantity": "estimated quantity with unit",
    "confidence": 0.95,
    "shelfLifeDays": 5
  }
]

Rules:
- Only identify food ingredients (not containers, utensils, or packaging)
- Be specific (e.g., "Cheddar Cheese" not just "Cheese")
- Estimate realistic quantities (e.g., "3 eggs", "1 cup milk", "2 tomatoes")
- Confidence should be 0.7-1.0 (omit items below 0.7)
- Maximum 20 items
- Common pantry staples are acceptable (salt, pepper, oil)
- shelfLifeDays: typical number of days the item stays good from today, stored the usual way (fridge for fresh food). Use null for long-life staples (rice, flour, spices, oil, canned food)
`;

    const text = await generateText([
      prompt,
      {
        inlineData: {
          mimeType: imageFile.type,
          data: base64Image,
        },
      },
    ]);

    // Parse JSON response
    let ingredients;
    try {
      ingredients = parseAiJson(text);
    } catch {
      reportBadAiAnswer("Failed to parse AI response", text);
      throw new UserError("Failed to read ingredients. Please try again.");
    }

    if (Array.isArray(ingredients)) {
      // Our shelf-life table wins; the AI's guess fills in items it doesn't know
      ingredients = ingredients
        .filter((item) => item?.name)
        .map((item) => ({
          ...item,
          shelfLifeDays: resolveShelfLifeDays(item.name, item.shelfLifeDays),
        }));
    }
    if (!Array.isArray(ingredients) || ingredients.length === 0) {
      throw new UserError(
        "No ingredients detected in the image. Please try a clearer photo."
      );
    }

    return {
      success: true,
      ingredients: ingredients.slice(0, 20),
      scansLimit: isPro ? "unlimited" : 10,
      message: `Found ${Math.min(ingredients.length, 20)} ingredients!`,
    };
  } catch (error) {
    await refundUsage(usage); // a failed scan doesn't count towards the limit
    return actionError(error, "Failed to scan image. Please try again.");
  }
}

// Save ingredients to pantry
export async function saveToPantry(formData) {
  try {
    const user = await requireUser();

    let ingredients;
    try {
      ingredients = JSON.parse(formData.get("ingredients"));
    } catch {
      ingredients = null;
    }

    const rows = (Array.isArray(ingredients) ? ingredients : [])
      .filter((ingredient) => String(ingredient?.name ?? "").trim())
      .slice(0, 50)
      .map((ingredient) => ({
        name: String(ingredient.name).trim(),
        quantity: String(ingredient.quantity ?? "").trim(),
        // A bad date from the review list is dropped rather than failing the save
        expiresAt: parseExpiryDate(ingredient.expiresAt) || null,
        imageUrl: "",
        ownerId: user.id,
      }));

    if (rows.length === 0) {
      throw new UserError("No ingredients to save");
    }

    const savedItems = await db.insert(pantryItems).values(rows).returning();

    return {
      success: true,
      savedItems,
      message: `Saved ${savedItems.length} items to your pantry!`,
    };
  } catch (error) {
    return actionError(error, "Failed to save items. Please try again.");
  }
}

// Add pantry item manually
export async function addPantryItemManually(formData) {
  try {
    const user = await requireUser();

    const name = String(formData.get("name") ?? "").trim();
    const quantity = String(formData.get("quantity") ?? "").trim();

    if (!name || !quantity) {
      throw new UserError("Name and quantity are required");
    }
    const expiresAt = readExpiryDate(formData);

    const [item] = await db
      .insert(pantryItems)
      .values({
        name,
        quantity,
        expiresAt,
        imageUrl: "",
        ownerId: user.id,
      })
      .returning();

    return {
      success: true,
      item,
      message: "Item added successfully!",
    };
  } catch (error) {
    return actionError(error, "Failed to add item. Please try again.");
  }
}

// Get user's pantry items
export async function getPantryItems() {
  try {
    const user = await requireUser();

    const [items, usage] = await Promise.all([
      db
        .select()
        .from(pantryItems)
        .where(eq(pantryItems.ownerId, user.id))
        .orderBy(desc(pantryItems.createdAt), desc(pantryItems.id)),
      getUsageSummary(user),
    ]);

    const isPro = user.subscriptionTier === "pro";

    return {
      success: true,
      items,
      usage,
      scansLimit: isPro ? "unlimited" : 10,
    };
  } catch (error) {
    return actionError(error, "Failed to load your pantry. Please refresh the page.");
  }
}

// Items that go off within the next few days, or already have, for the
// dashboard's "use it up" reminder. The browser works out the exact status
// in the user's own time zone.
export async function getUseItUpItems({ today: clientToday } = {}) {
  try {
    const user = await requireUser();
    const today = pickToday(clientToday);

    const items = await db
      .select({ id: pantryItems.id, name: pantryItems.name, expiresAt: pantryItems.expiresAt })
      .from(pantryItems)
      .where(
        and(
          eq(pantryItems.ownerId, user.id),
          isNotNull(pantryItems.expiresAt),
          lte(pantryItems.expiresAt, addDays(today, SOON_DAYS))
        )
      )
      .orderBy(asc(pantryItems.expiresAt), asc(pantryItems.id))
      .limit(20);

    return { success: true, items };
  } catch (error) {
    return actionError(error, "Failed to check your pantry.");
  }
}

// Delete pantry item (only if it belongs to the signed-in user)
export async function deletePantryItem(formData) {
  try {
    const user = await requireUser();

    const itemId = parseId(formData.get("itemId"), "Item ID");

    const deleted = await db
      .delete(pantryItems)
      .where(and(eq(pantryItems.id, itemId), eq(pantryItems.ownerId, user.id)))
      .returning({ id: pantryItems.id });

    if (deleted.length === 0) {
      throw new UserError("Item not found");
    }

    return {
      success: true,
      message: "Item removed from pantry",
    };
  } catch (error) {
    return actionError(error, "Failed to delete item. Please try again.");
  }
}

// Update pantry item (only if it belongs to the signed-in user)
export async function updatePantryItem(formData) {
  try {
    const user = await requireUser();

    const itemId = parseId(formData.get("itemId"), "Item ID");
    const name = String(formData.get("name") ?? "").trim();
    const quantity = String(formData.get("quantity") ?? "").trim();

    if (!name) {
      throw new UserError("Name is required");
    }

    const changes = { name, quantity };
    // Only touch the use-by date when the form sends one ("" clears it)
    if (formData.has("expiresAt")) changes.expiresAt = readExpiryDate(formData);

    const [item] = await db
      .update(pantryItems)
      .set(changes)
      .where(and(eq(pantryItems.id, itemId), eq(pantryItems.ownerId, user.id)))
      .returning();

    if (!item) {
      throw new UserError("Item not found");
    }

    return {
      success: true,
      item,
      message: "Item updated successfully",
    };
  } catch (error) {
    return actionError(error, "Failed to update item. Please try again.");
  }
}
