import { beforeEach, describe, expect, it, vi } from "vitest";

// Signed-in user and AI answers are faked; the database is real
const auth = vi.hoisted(() => ({ user: null }));
vi.mock("@/lib/checkUser", () => ({ checkUser: async () => auth.user }));
const ai = vi.hoisted(() => ({ generateText: vi.fn() }));
vi.mock("@/lib/gemini", () => ai);

import { eq } from "drizzle-orm";
import { db, pantryItems, usageEvents } from "@/lib/db";
import { UserError } from "@/lib/errors";
import {
  addPantryItemManually,
  deletePantryItem,
  getPantryItems,
  getUseItUpItems,
  saveToPantry,
  scanPantryImage,
  updatePantryItem,
} from "@/actions/pantry.actions";
import { addDays } from "@/lib/expiry";
import { createUser, form, hasDb, resetDb } from "./helpers";

const today = new Date().toISOString().slice(0, 10);

const photo = (type = "image/jpeg", bytes = 1000) => new File([new Uint8Array(bytes)], "fridge.jpg", { type });
const countScans = async (user) =>
  (await db.select().from(usageEvents).where(eq(usageEvents.userId, user.id))).length;

describe.skipIf(!hasDb)("pantry actions", () => {
  let user;
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    ai.generateText.mockReset();
    await resetDb();
    user = auth.user = await createUser("free");
  });

  describe("signed out", () => {
    it.each([
      ["getPantryItems", () => getPantryItems()],
      ["addPantryItemManually", () => addPantryItemManually(form({ name: "Egg", quantity: "2" }))],
      ["scanPantryImage", () => scanPantryImage(form({ image: photo() }))],
    ])("%s asks to sign in", async (_, call) => {
      auth.user = null;
      expect(await call()).toEqual({ success: false, error: "Please sign in to continue." });
    });
  });

  describe("manual add, list, edit, delete", () => {
    it("adds an item and lists it", async () => {
      const added = await addPantryItemManually(form({ name: "  Eggs ", quantity: " 12 " }));
      expect(added).toMatchObject({ success: true, item: { name: "Eggs", quantity: "12" } });
      const list = await getPantryItems();
      expect(list).toMatchObject({ success: true, scansLimit: 10 });
      expect(list.items.map((i) => i.name)).toEqual(["Eggs"]);
    });

    it("requires a name and quantity", async () => {
      expect(await addPantryItemManually(form({ name: " ", quantity: "1" }))).toMatchObject({
        success: false,
        error: "Name and quantity are required",
      });
      expect((await addPantryItemManually(form({ name: "Milk" }))).success).toBe(false);
    });

    it("lists newest first and shows Pro users 'unlimited'", async () => {
      await addPantryItemManually(form({ name: "First", quantity: "1" }));
      await addPantryItemManually(form({ name: "Second", quantity: "1" }));
      expect((await getPantryItems()).items.map((i) => i.name)).toEqual(["Second", "First"]);
      auth.user = { ...user, subscriptionTier: "pro" };
      expect((await getPantryItems()).scansLimit).toBe("unlimited");
    });

    it("edits an item", async () => {
      const { item } = await addPantryItemManually(form({ name: "Milk", quantity: "1 L" }));
      const result = await updatePantryItem(form({ itemId: item.id, name: "Oat milk", quantity: "2 L" }));
      expect(result).toMatchObject({ success: true, item: { name: "Oat milk", quantity: "2 L" } });
    });

    it("rejects an edit with an empty name, with a clear message", async () => {
      const { item } = await addPantryItemManually(form({ name: "Milk", quantity: "1 L" }));
      expect(await updatePantryItem(form({ itemId: item.id, name: "  ", quantity: "1" }))).toEqual({
        success: false,
        error: "Name is required",
      });
    });

    it("deletes an item", async () => {
      const { item } = await addPantryItemManually(form({ name: "Milk", quantity: "1 L" }));
      expect((await deletePantryItem(form({ itemId: item.id }))).success).toBe(true);
      expect((await getPantryItems()).items).toEqual([]);
      expect(await deletePantryItem(form({ itemId: item.id }))).toMatchObject({ error: "Item not found" });
    });

    it("rejects bad item ids", async () => {
      expect(await deletePantryItem(form({ itemId: "abc" }))).toMatchObject({ error: "Item ID is required" });
      expect(await updatePantryItem(form({ name: "x" }))).toMatchObject({ error: "Item ID is required" });
    });

    it("never lets one user see, edit or delete another user's items", async () => {
      const { item } = await addPantryItemManually(form({ name: "Mine", quantity: "1" }));
      auth.user = await createUser("free", "intruder");
      expect((await getPantryItems()).items).toEqual([]);
      expect(await updatePantryItem(form({ itemId: item.id, name: "Hacked", quantity: "0" }))).toMatchObject({
        error: "Item not found",
      });
      expect(await deletePantryItem(form({ itemId: item.id }))).toMatchObject({ error: "Item not found" });
      const [row] = await db.select().from(pantryItems).where(eq(pantryItems.id, item.id));
      expect(row.name).toBe("Mine");
    });
  });

  describe("AI scan", () => {
    it("returns the ingredients the AI found and counts one scan", async () => {
      ai.generateText.mockResolvedValue(
        '```json\n[{"name":"Tomato","quantity":"3","confidence":0.9},{"name":"Egg","quantity":"6","confidence":0.95}]\n```'
      );
      const result = await scanPantryImage(form({ image: photo() }));
      expect(result).toMatchObject({ success: true, scansLimit: 10, message: "Found 2 ingredients!" });
      expect(result.ingredients.map((i) => i.name)).toEqual(["Tomato", "Egg"]);
      // The photo is sent to the AI as base64 with its type
      const [, image] = ai.generateText.mock.calls[0][0];
      expect(image.inlineData.mimeType).toBe("image/jpeg");
      expect(await countScans(user)).toBe(1);
    });

    it("keeps at most 20 ingredients and drops ones without a name", async () => {
      const many = Array.from({ length: 25 }, (_, i) => ({ name: `Item ${i}`, quantity: "1" }));
      ai.generateText.mockResolvedValue(JSON.stringify([{ quantity: "1" }, ...many]));
      const result = await scanPantryImage(form({ image: photo() }));
      expect(result.ingredients).toHaveLength(20);
      expect(result.ingredients[0].name).toBe("Item 0");
    });

    it.each([
      ["no image", form({}), "No image provided"],
      ["a non-image file", form({ image: photo("application/pdf") }), "Please upload a photo (JPG, PNG or WebP)."],
      ["a photo over 4 MB", form({ image: photo("image/jpeg", 4 * 1024 * 1024 + 1) }), "That photo is too large. Please use one under 4 MB."],
    ])("rejects %s without counting a scan", async (_, data, message) => {
      expect(await scanPantryImage(data)).toEqual({ success: false, error: message });
      expect(ai.generateText).not.toHaveBeenCalled();
      expect(await countScans(user)).toBe(0);
    });

    it.each([
      ["the AI is busy", () => Promise.reject(new UserError("Our AI is busy right now. Please try again in a minute.")), "Our AI is busy right now. Please try again in a minute."],
      ["the AI fails unexpectedly", () => Promise.reject(new Error("[400 Bad Request] bad image")), "Failed to scan image. Please try again."],
      ["the answer isn't JSON", () => Promise.resolve("I see a fridge"), "Failed to read ingredients. Please try again."],
      ["nothing is found", () => Promise.resolve("[]"), "No ingredients detected in the image. Please try a clearer photo."],
    ])("when %s: shows a clear message and doesn't count the scan", async (_, answer, message) => {
      ai.generateText.mockImplementation(answer);
      expect(await scanPantryImage(form({ image: photo() }))).toEqual({ success: false, error: message });
      expect(await countScans(user)).toBe(0);
    });

    it("blocks a Free user's 11th scan with an upgrade message", async () => {
      ai.generateText.mockResolvedValue('[{"name":"Egg","quantity":"1"}]');
      await db.insert(usageEvents).values(Array.from({ length: 10 }, () => ({ userId: user.id, kind: "pantry_scan" })));
      const result = await scanPantryImage(form({ image: photo() }));
      expect(result).toMatchObject({ success: false, limitReached: true, isPro: false });
      expect(result.error).toMatch(/used all 10 free scans.*Upgrade to Pro/);
      expect(ai.generateText).not.toHaveBeenCalled();
      expect(await countScans(user)).toBe(10);
    });

    it("lets a Pro user keep scanning past 10", async () => {
      auth.user = { ...user, subscriptionTier: "pro" };
      ai.generateText.mockResolvedValue('[{"name":"Egg","quantity":"1"}]');
      await db.insert(usageEvents).values(Array.from({ length: 10 }, () => ({ userId: user.id, kind: "pantry_scan" })));
      expect(await scanPantryImage(form({ image: photo() }))).toMatchObject({ success: true, scansLimit: "unlimited" });
    });
  });

  describe("save scanned items", () => {
    it("saves the reviewed items", async () => {
      const result = await saveToPantry(
        form({ ingredients: JSON.stringify([{ name: " Tomato ", quantity: "3" }, { name: "Basil" }]) })
      );
      expect(result).toMatchObject({ success: true, message: "Saved 2 items to your pantry!" });
      expect(result.savedItems.map((i) => [i.name, i.quantity])).toEqual([["Tomato", "3"], ["Basil", ""]]);
    });

    it.each([
      ["an empty list", "[]"],
      ["items without names", '[{"quantity":"1"},{"name":"  "}]'],
      ["broken JSON", "not json"],
    ])("rejects %s with a clear message", async (_, ingredients) => {
      expect(await saveToPantry(form({ ingredients }))).toEqual({ success: false, error: "No ingredients to save" });
    });
  });
  describe("use-by dates", () => {
    it("adds an item with a use-by date, or without one", async () => {
      const withDate = await addPantryItemManually(form({ name: "Milk", quantity: "1 L", expiresAt: "2026-12-14" }));
      expect(withDate.item.expiresAt).toBe("2026-12-14");
      const noDate = await addPantryItemManually(form({ name: "Rice", quantity: "1 kg", expiresAt: "" }));
      expect(noDate.item.expiresAt).toBeNull();
      const oldForm = await addPantryItemManually(form({ name: "Salt", quantity: "1" }));
      expect(oldForm.item.expiresAt).toBeNull();
    });

    it("rejects a date that isn't real", async () => {
      expect(await addPantryItemManually(form({ name: "Milk", quantity: "1", expiresAt: "2026-02-30" }))).toEqual({
        success: false,
        error: "Please pick a valid use-by date.",
      });
      expect(await db.select().from(pantryItems)).toEqual([]);
    });

    it("sets, keeps and clears the date when editing", async () => {
      const { item } = await addPantryItemManually(form({ name: "Milk", quantity: "1 L" }));
      const set = await updatePantryItem(form({ itemId: item.id, name: "Milk", quantity: "1 L", expiresAt: "2026-12-20" }));
      expect(set.item.expiresAt).toBe("2026-12-20");
      // A form without the field leaves the date alone
      const kept = await updatePantryItem(form({ itemId: item.id, name: "Oat milk", quantity: "1 L" }));
      expect(kept.item.expiresAt).toBe("2026-12-20");
      const cleared = await updatePantryItem(form({ itemId: item.id, name: "Oat milk", quantity: "1 L", expiresAt: "" }));
      expect(cleared.item.expiresAt).toBeNull();
      expect(await updatePantryItem(form({ itemId: item.id, name: "Milk", expiresAt: "soon" }))).toMatchObject({
        error: "Please pick a valid use-by date.",
      });
    });

    it("saves scanned items with their reviewed dates, dropping bad ones", async () => {
      const result = await saveToPantry(
        form({
          ingredients: JSON.stringify([
            { name: "Spinach", quantity: "1 bag", expiresAt: "2026-12-13" },
            { name: "Rice", quantity: "1 kg", expiresAt: "" },
            { name: "Eggs", quantity: "6", expiresAt: "next week" },
          ]),
        })
      );
      expect(result.savedItems.map((i) => [i.name, i.expiresAt])).toEqual([
        ["Spinach", "2026-12-13"],
        ["Rice", null],
        ["Eggs", null],
      ]);
    });

    it("scan suggests a shelf life: our table first, the AI's guess for the rest", async () => {
      ai.generateText.mockResolvedValue(
        JSON.stringify([
          { name: "Chicken breast", quantity: "500g", shelfLifeDays: 10 },
          { name: "Rice", quantity: "1 kg", shelfLifeDays: 3 },
          { name: "Dragon fruit", quantity: "1", shelfLifeDays: 6 },
          { name: "Mystery jar", quantity: "1" },
        ])
      );
      const result = await scanPantryImage(form({ image: photo() }));
      expect(result.ingredients.map((i) => [i.name, i.shelfLifeDays])).toEqual([
        ["Chicken breast", 2],
        ["Rice", null],
        ["Dragon fruit", 6],
        ["Mystery jar", null],
      ]);
      expect(ai.generateText.mock.calls[0][0][0]).toContain("shelfLifeDays");
    });

    it("lists the user's own items that go off within 3 days or already have", async () => {
      await db.insert(pantryItems).values([
        { name: "Old milk", expiresAt: addDays(today, -2), ownerId: user.id },
        { name: "Spinach", expiresAt: addDays(today, 1), ownerId: user.id },
        { name: "Chicken", expiresAt: today, ownerId: user.id },
        { name: "Yogurt", expiresAt: addDays(today, 3), ownerId: user.id },
        { name: "Cheese", expiresAt: addDays(today, 4), ownerId: user.id },
        { name: "Rice", ownerId: user.id },
      ]);
      const neighbour = await createUser("free", "neighbour");
      await db.insert(pantryItems).values({ name: "Their fish", expiresAt: today, ownerId: neighbour.id });

      const result = await getUseItUpItems({ today });
      expect(result.success).toBe(true);
      expect(result.items.map((i) => i.name)).toEqual(["Old milk", "Chicken", "Spinach", "Yogurt"]);
    });

    it("asks signed-out visitors to sign in", async () => {
      auth.user = null;
      expect(await getUseItUpItems()).toEqual({ success: false, error: "Please sign in to continue." });
    });
  });
});
