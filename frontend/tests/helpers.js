// Shared helpers for tests that use the test database
import { sql } from "drizzle-orm";
import { db, users } from "@/lib/db";

export const hasDb = Boolean(process.env.DATABASE_URL);

export async function resetDb() {
  await db.execute(
    sql`truncate usage_events, saved_recipes, pantry_items, recipes, users restart identity cascade`
  );
}

export async function createUser(tier = "free", name = "test") {
  const [user] = await db
    .insert(users)
    .values({
      clerkId: `user_${name}_${Math.random().toString(36).slice(2)}`,
      email: `${name}@example.com`,
      subscriptionTier: tier,
    })
    .returning();
  return user;
}

export function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}
