import { and, count, eq, gte, inArray, sql } from "drizzle-orm";
import { db, usageEvents } from "@/lib/db";

const DAY_MS = 24 * 60 * 60 * 1000;

// Plan limits. Free limits reset on a rolling 30-day window; Pro is
// effectively unlimited, with a daily cap against abuse.
export const USAGE_LIMITS = {
  pantry_scan: {
    free: { max: 10, windowMs: 30 * DAY_MS },
    pro: { max: 1000, windowMs: DAY_MS },
  },
  // AI recipes: pantry suggestion runs and new "How to Cook?" recipes share one limit
  ai_recipes: {
    free: { max: 5, windowMs: 30 * DAY_MS },
    pro: { max: 1000, windowMs: DAY_MS },
  },
};

// Which limit each kind of use counts towards
export const LIMIT_FOR_KIND = {
  pantry_scan: "pantry_scan",
  pantry_suggestions: "ai_recipes",
  recipe_generation: "ai_recipes",
};

const kindsForLimit = (limit) =>
  Object.keys(LIMIT_FOR_KIND).filter((kind) => LIMIT_FOR_KIND[kind] === limit);

// Records one use of `kind` for the user if they are under their plan's limit.
// Returns { allowed, used, limit }. Runs in a transaction with a per-user lock
// so parallel requests can't slip past the limit.
export async function consumeUsage(user, kind) {
  const limitName = LIMIT_FOR_KIND[kind];
  if (!limitName) throw new Error(`Unknown usage kind: ${kind}`);

  const tier = user.subscriptionTier === "pro" ? "pro" : "free";
  const { max, windowMs } = USAGE_LIMITS[limitName][tier];
  const since = new Date(Date.now() - windowMs);

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${user.id}, hashtext(${limitName}))`);

    const [{ used }] = await tx
      .select({ used: count() })
      .from(usageEvents)
      .where(
        and(
          eq(usageEvents.userId, user.id),
          inArray(usageEvents.kind, kindsForLimit(limitName)),
          gte(usageEvents.createdAt, since)
        )
      );

    if (used >= max) return { allowed: false, used, limit: max };

    const [event] = await tx
      .insert(usageEvents)
      .values({ userId: user.id, kind })
      .returning({ id: usageEvents.id });
    return { allowed: true, used: used + 1, limit: max, eventId: event.id };
  });
}

// Gives back a use recorded by consumeUsage, e.g. when the AI call failed,
// so users aren't charged for errors they didn't cause.
export async function refundUsage(usage) {
  if (!usage?.eventId) return;
  try {
    await db.delete(usageEvents).where(eq(usageEvents.id, usage.eventId));
  } catch (error) {
    console.error("Failed to refund usage:", error);
  }
}

// How much of each limit the user has left, for the "3 of 5 left" meters.
// Pro limits are only an abuse cap, so they show as unlimited.
export async function getUsageSummary(user) {
  const tier = user.subscriptionTier === "pro" ? "pro" : "free";
  const summary = {};
  await Promise.all(
    Object.keys(USAGE_LIMITS).map(async (limitName) => {
      if (tier === "pro") {
        summary[limitName] = { unlimited: true };
        return;
      }
      const { max, windowMs } = USAGE_LIMITS[limitName].free;
      const [{ used }] = await db
        .select({ used: count() })
        .from(usageEvents)
        .where(
          and(
            eq(usageEvents.userId, user.id),
            inArray(usageEvents.kind, kindsForLimit(limitName)),
            gte(usageEvents.createdAt, new Date(Date.now() - windowMs))
          )
        );
      summary[limitName] = { used, limit: max, left: Math.max(0, max - used) };
    })
  );
  return summary;
}
