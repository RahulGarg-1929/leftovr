import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db, users } from "@/lib/db";

// Returns the signed-in user's database row, creating it on first visit
// and keeping their subscription tier in sync with Clerk billing.
//
// auth() reads the session cookie locally, so the usual case (a returning
// user) costs one database query. The slower currentUser() call to Clerk's
// API (~150 ms) is only made on a user's first visit, to fill in their
// profile. cache() shares the result between the header, the page and
// actions within one request.
export const checkUser = cache(async () => {
  const { userId, has } = await auth();

  if (!userId) {
    return null;
  }

  if (!process.env.DATABASE_URL) {
    console.error("❌ DATABASE_URL is missing in .env.local");
    return null;
  }

  // Check if user has Pro plan
  const subscriptionTier = has({ plan: "pro" }) ? "pro" : "free";

  try {
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, userId))
      .limit(1);

    if (existingUser) {
      // Update subscription tier if changed
      if (existingUser.subscriptionTier !== subscriptionTier) {
        await db
          .update(users)
          .set({ subscriptionTier })
          .where(eq(users.id, existingUser.id));
      }

      return { ...existingUser, subscriptionTier };
    }

    // First visit: get their profile from Clerk
    const user = await currentUser();
    if (!user) return null;

    const email = user.emailAddresses[0]?.emailAddress || "";

    // Create new user (ignore the insert if a parallel request already did it)
    await db
      .insert(users)
      .values({
        clerkId: user.id,
        email,
        username: user.username || email.split("@")[0],
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        imageUrl: user.imageUrl || "",
        subscriptionTier,
      })
      .onConflictDoNothing({ target: users.clerkId });

    const [newUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, userId))
      .limit(1);

    return newUser ?? null;
  } catch (error) {
    console.error("❌ Error in checkUser:", error.message);
    return null;
  }
});
