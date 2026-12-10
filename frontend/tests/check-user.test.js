import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake Clerk: who is signed in, and whether they have the Pro plan
const clerk = vi.hoisted(() => ({ user: null, plan: null, currentUserCalls: 0 }));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => {
    clerk.currentUserCalls++;
    return clerk.user;
  },
  auth: async () => ({
    userId: clerk.user?.id ?? null,
    has: ({ plan }) => plan === clerk.plan,
  }),
}));

import { eq } from "drizzle-orm";
import { db, users } from "@/lib/db";
import { checkUser } from "@/lib/checkUser";
import { hasDb, resetDb } from "./helpers";

const clerkUser = {
  id: "user_abc",
  emailAddresses: [{ emailAddress: "cook@example.com" }],
  username: null,
  firstName: "Sam",
  lastName: "Cook",
  imageUrl: "https://img.example.com/sam.png",
};

describe.skipIf(!hasDb)("checkUser", () => {
  beforeEach(async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await resetDb();
    clerk.user = clerkUser;
    clerk.plan = null;
    clerk.currentUserCalls = 0;
  });

  it("returns null when nobody is signed in", async () => {
    clerk.user = null;
    expect(await checkUser()).toBeNull();
  });

  it("creates the user on first visit, on the Free plan", async () => {
    const user = await checkUser();
    expect(user).toMatchObject({
      clerkId: "user_abc",
      email: "cook@example.com",
      username: "cook", // from the email when there's no username
      firstName: "Sam",
      subscriptionTier: "free",
    });
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("returns the same row on later visits", async () => {
    const first = await checkUser();
    const second = await checkUser();
    expect(second.id).toBe(first.id);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("only asks Clerk's API for the profile on the first visit", async () => {
    await checkUser();
    await checkUser();
    await checkUser();
    expect(clerk.currentUserCalls).toBe(1);
  });

  it("creates only one row when several requests arrive at once", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => checkUser()));
    expect(new Set(results.map((u) => u.id)).size).toBe(1);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("follows the user's Clerk plan when they upgrade and cancel", async () => {
    await checkUser();
    clerk.plan = "pro";
    expect((await checkUser()).subscriptionTier).toBe("pro");
    let [row] = await db.select().from(users).where(eq(users.clerkId, "user_abc"));
    expect(row.subscriptionTier).toBe("pro");

    clerk.plan = null;
    expect((await checkUser()).subscriptionTier).toBe("free");
    [row] = await db.select().from(users).where(eq(users.clerkId, "user_abc"));
    expect(row.subscriptionTier).toBe("free");
  });

  it("new Pro users start on Pro", async () => {
    clerk.plan = "pro";
    expect((await checkUser()).subscriptionTier).toBe("pro");
  });
});
