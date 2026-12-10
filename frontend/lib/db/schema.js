import { sql } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  jsonb,
  date,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

// App users, linked to Clerk by clerkId
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  clerkId: text("clerk_id").notNull().unique(),
  email: text("email").notNull(),
  username: text("username"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  imageUrl: text("image_url"),
  subscriptionTier: text("subscription_tier", { enum: ["free", "pro"] })
    .notNull()
    .default("free"),
  ...timestamps,
});

// AI-generated recipes, shared by all users (one row per title)
export const recipes = pgTable(
  "recipes",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    cuisine: text("cuisine"),
    category: text("category"),
    ingredients: jsonb("ingredients").notNull(),
    instructions: jsonb("instructions").notNull(),
    imageUrl: text("image_url"),
    isPublic: boolean("is_public").notNull().default(true),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    prepTime: integer("prep_time"),
    cookTime: integer("cook_time"),
    servings: integer("servings"),
    nutrition: jsonb("nutrition"),
    tips: jsonb("tips"),
    substitutions: jsonb("substitutions"),
    ...timestamps,
  },
  (t) => [uniqueIndex("recipes_title_lower_idx").on(sql`lower(${t.title})`)]
);

// A user's bookmarked recipes
export const savedRecipes = pgTable(
  "saved_recipes",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    savedAt: timestamp("saved_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("saved_recipes_user_recipe_idx").on(t.userId, t.recipeId)]
);

// Ingredients in a user's pantry
export const pantryItems = pgTable(
  "pantry_items",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    quantity: text("quantity"),
    imageUrl: text("image_url"),
    // Optional "use by" day, e.g. "2026-12-14" (see lib/expiry.js)
    expiresAt: date("expires_at", { mode: "string" }),
    // Added by "Try a sample pantry", so they can be removed in one click
    isSample: boolean("is_sample").notNull().default(false),
    ownerId: integer("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("pantry_items_owner_idx").on(t.ownerId)]
);

// One row per metered AI action (pantry scan, pantry recipe suggestions,
// new "How to Cook?" recipe),
// used to enforce the Free and Pro plan limits
export const usageEvents = pgTable(
  "usage_events",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["pantry_scan", "pantry_suggestions", "recipe_generation"],
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("usage_events_user_kind_created_idx").on(t.userId, t.kind, t.createdAt)]
);
