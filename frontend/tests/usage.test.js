import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db, usageEvents } from "@/lib/db";
import { consumeUsage, getUsageSummary, LIMIT_FOR_KIND, refundUsage, USAGE_LIMITS } from "@/lib/usage";
import { createUser, hasDb, resetDb } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

// Adds `n` past uses of `kind`, `ageMs` ago
async function addEvents(user, kind, n, ageMs = 0) {
  const createdAt = new Date(Date.now() - ageMs);
  await db.insert(usageEvents).values(Array.from({ length: n }, () => ({ userId: user.id, kind, createdAt })));
}

describe("plan limits", () => {
  it("match the pricing page", () => {
    expect(USAGE_LIMITS.pantry_scan.free).toEqual({ max: 10, windowMs: 30 * DAY });
    expect(USAGE_LIMITS.ai_recipes.free).toEqual({ max: 5, windowMs: 30 * DAY });
    expect(USAGE_LIMITS.pantry_scan.pro.max).toBeGreaterThanOrEqual(1000);
    expect(USAGE_LIMITS.ai_recipes.pro.max).toBeGreaterThanOrEqual(1000);
  });

  it("pantry suggestions and new 'How to Cook?' recipes share the AI recipe limit", () => {
    expect(LIMIT_FOR_KIND).toEqual({
      pantry_scan: "pantry_scan",
      pantry_suggestions: "ai_recipes",
      recipe_generation: "ai_recipes",
    });
  });
});

describe.skipIf(!hasDb)("consumeUsage / refundUsage (database)", () => {
  beforeEach(resetDb);

  it("lets a Free user scan 10 times, then blocks the 11th", async () => {
    const user = await createUser("free");
    for (let i = 1; i <= 10; i++) {
      const result = await consumeUsage(user, "pantry_scan");
      expect(result).toMatchObject({ allowed: true, used: i, limit: 10 });
      expect(result.eventId).toBeTypeOf("number");
    }
    expect(await consumeUsage(user, "pantry_scan")).toMatchObject({ allowed: false, used: 10, limit: 10 });
  });

  it("lets a Free user get 5 suggestion runs, then blocks the 6th", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_suggestions", 4);
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(true);
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(false);
  });

  it("counts suggestions and new recipes together (5 in total)", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_suggestions", 3);
    expect((await consumeUsage(user, "recipe_generation")).allowed).toBe(true);
    expect(await consumeUsage(user, "recipe_generation")).toMatchObject({ allowed: true, used: 5 });
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(false);
    expect((await consumeUsage(user, "recipe_generation")).allowed).toBe(false);
  });

  it("rejects unknown kinds", async () => {
    const user = await createUser("free");
    await expect(consumeUsage(user, "teleport")).rejects.toThrow("Unknown usage kind");
  });

  it("counts scans and AI recipes separately", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_scan", 10);
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(true);
    expect((await consumeUsage(user, "recipe_generation")).allowed).toBe(true);
  });

  it("counts each user separately", async () => {
    const a = await createUser("free", "a");
    const b = await createUser("free", "b");
    await addEvents(a, "pantry_scan", 10);
    expect((await consumeUsage(a, "pantry_scan")).allowed).toBe(false);
    expect((await consumeUsage(b, "pantry_scan")).allowed).toBe(true);
  });

  it("forgets uses older than 30 days (rolling window)", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_scan", 10, 31 * DAY);
    await addEvents(user, "pantry_scan", 9, 29 * DAY);
    expect(await consumeUsage(user, "pantry_scan")).toMatchObject({ allowed: true, used: 10 });
    expect((await consumeUsage(user, "pantry_scan")).allowed).toBe(false);
  });

  it("lets Pro users go past the Free limits", async () => {
    const user = await createUser("pro");
    await addEvents(user, "pantry_scan", 50);
    expect(await consumeUsage(user, "pantry_scan")).toMatchObject({ allowed: true, limit: 1000 });
  });

  it("caps Pro at 1000 a day, counting only the last 24 hours", async () => {
    const user = await createUser("pro");
    await addEvents(user, "pantry_suggestions", 1000, 2 * DAY);
    await addEvents(user, "pantry_suggestions", 999);
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(true);
    expect((await consumeUsage(user, "pantry_suggestions")).allowed).toBe(false);
  });

  it("treats an unknown tier as Free", async () => {
    const user = { ...(await createUser("free")), subscriptionTier: undefined };
    await addEvents(user, "pantry_scan", 10);
    expect((await consumeUsage(user, "pantry_scan")).allowed).toBe(false);
  });

  it("can't be beaten by many requests at the same moment", async () => {
    const user = await createUser("free");
    const results = await Promise.all(Array.from({ length: 25 }, () => consumeUsage(user, "pantry_scan")));
    expect(results.filter((r) => r.allowed)).toHaveLength(10);
    const [{ n }] = (await db.execute(sql`select count(*)::int as n from usage_events`)).rows;
    expect(n).toBe(10);
  });

  it("refunds a use, so it can be used again", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_scan", 9);
    const usage = await consumeUsage(user, "pantry_scan");
    expect((await consumeUsage(user, "pantry_scan")).allowed).toBe(false);
    await refundUsage(usage);
    expect((await consumeUsage(user, "pantry_scan")).allowed).toBe(true);
  });

  it("refundUsage ignores missing or blocked usage", async () => {
    await expect(refundUsage(undefined)).resolves.toBeUndefined();
    await expect(refundUsage({ allowed: false })).resolves.toBeUndefined();
  });
});

describe.skipIf(!hasDb)("getUsageSummary (database)", () => {
  beforeEach(resetDb);

  it("shows what a Free user has left in this month's window", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_scan", 3);
    await addEvents(user, "pantry_suggestions", 1);
    await addEvents(user, "recipe_generation", 1);
    await addEvents(user, "pantry_suggestions", 2, 31 * DAY); // older than the window
    expect(await getUsageSummary(user)).toEqual({
      pantry_scan: { used: 3, limit: 10, left: 7 },
      ai_recipes: { used: 2, limit: 5, left: 3 },
    });
  });

  it("never goes below zero", async () => {
    const user = await createUser("free");
    await addEvents(user, "pantry_suggestions", 7);
    expect((await getUsageSummary(user)).ai_recipes).toEqual({ used: 7, limit: 5, left: 0 });
  });

  it("is unlimited for Pro", async () => {
    const user = await createUser("pro");
    expect(await getUsageSummary(user)).toEqual({
      pantry_scan: { unlimited: true },
      ai_recipes: { unlimited: true },
    });
  });
});
