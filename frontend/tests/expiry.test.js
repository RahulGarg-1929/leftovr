import { describe, expect, it } from "vitest";
import {
  addDays,
  cleanShelfLifeDays,
  daysBetween,
  daysLeftLabel,
  defaultExpiryDate,
  expiryStatus,
  groupByUrgency,
  localDateString,
  parseExpiryDate,
  pickToday,
  rankUseItUp,
  resolveShelfLifeDays,
  sortByExpiry,
  suggestShelfLifeDays,
} from "@/lib/expiry";

const TODAY = "2026-12-10";

describe("suggestShelfLifeDays", () => {
  it.each([
    ["Chicken breast", 2],
    ["Salmon fillets", 2],
    ["Minced beef", 2],
    ["Eggs", 21],
    ["Whole milk", 7],
    ["Greek yogurt", 10],
    ["Cheddar Cheese", 21],
    ["Cream cheese", 7],
    ["Paneer", 5],
    ["Baby spinach", 4],
    ["Fresh coriander", 5],
    ["Tomatoes", 7],
    ["Red bell pepper", 7],
    ["Bananas", 5],
    ["Strawberries", 4],
    ["Apples", 30],
    ["Potatoes", 30],
    ["Sweet potato", 21],
    ["Sourdough bread", 5],
    ["Leftover curry", 3],
  ])("%s keeps about %i days", (name, days) => {
    expect(suggestShelfLifeDays(name)).toBe(days);
  });

  it.each([
    "Basmati rice",
    "Plain flour",
    "Olive oil",
    "Salt",
    "Garlic powder",
    "Frozen peas",
    "Canned tuna",
    "Fish sauce",
    "Peanut butter",
    "Milk chocolate",
    "Black pepper",
    "Red lentils",
  ])("%s is a long-life staple (null)", (name) => {
    expect(suggestShelfLifeDays(name)).toBeNull();
  });

  it("returns undefined for things it doesn't know", () => {
    expect(suggestShelfLifeDays("Dragon fruit")).toBeUndefined();
    expect(suggestShelfLifeDays("")).toBeUndefined();
    expect(suggestShelfLifeDays(null)).toBeUndefined();
  });

  it("matches whole words only", () => {
    // "ham" must not match "graham", "egg" must not match "eggplant"
    expect(suggestShelfLifeDays("Graham crackers")).toBeUndefined();
    expect(suggestShelfLifeDays("Eggplant")).toBe(5);
  });
});

describe("AI shelf-life guesses", () => {
  it("cleans the AI's number", () => {
    expect(cleanShelfLifeDays(4)).toBe(4);
    expect(cleanShelfLifeDays("6.4")).toBe(6);
    expect(cleanShelfLifeDays(5000)).toBe(365);
    expect(cleanShelfLifeDays(0)).toBeNull();
    expect(cleanShelfLifeDays(-3)).toBeNull();
    expect(cleanShelfLifeDays("soon")).toBeNull();
    expect(cleanShelfLifeDays(null)).toBeNull();
  });

  it("prefers our table and only uses the AI for unknown items", () => {
    expect(resolveShelfLifeDays("Chicken thighs", 30)).toBe(2);
    expect(resolveShelfLifeDays("Rice", 3)).toBeNull();
    expect(resolveShelfLifeDays("Dragon fruit", 6)).toBe(6);
    expect(resolveShelfLifeDays("Dragon fruit", null)).toBeNull();
  });
});

describe("calendar days", () => {
  it("adds days across months and years", () => {
    expect(addDays(TODAY, 2)).toBe("2026-12-12");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("counts days between dates", () => {
    expect(daysBetween(TODAY, "2026-12-13")).toBe(3);
    expect(daysBetween(TODAY, "2026-12-08")).toBe(-2);
  });

  it("gives a default use-by date, or null when there's no suggestion", () => {
    expect(defaultExpiryDate("Chicken", TODAY)).toBe("2026-12-12");
    expect(defaultExpiryDate("Rice", TODAY)).toBeNull();
    expect(defaultExpiryDate("Dragon fruit", TODAY)).toBeNull();
    expect(defaultExpiryDate("Dragon fruit", TODAY, 6)).toBe("2026-12-16");
  });

  it("reads the local calendar day", () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("parses form dates", () => {
    expect(parseExpiryDate("2026-12-14")).toBe("2026-12-14");
    expect(parseExpiryDate(" ")).toBeNull();
    expect(parseExpiryDate(null)).toBeNull();
    expect(parseExpiryDate("2026-02-30")).toBe(false);
    expect(parseExpiryDate("14/12/2026")).toBe(false);
    expect(parseExpiryDate("1999-01-01")).toBe(false);
  });

  it("trusts the browser's today only if it is within a day of the server's", () => {
    const now = new Date("2026-12-10T22:00:00Z");
    expect(pickToday("2026-12-11", now)).toBe("2026-12-11"); // ahead of UTC, e.g. India
    expect(pickToday("2026-12-09", now)).toBe("2026-12-09");
    expect(pickToday("2027-01-01", now)).toBe("2026-12-10");
    expect(pickToday(undefined, now)).toBe("2026-12-10");
    expect(pickToday("nonsense", now)).toBe("2026-12-10");
  });
});

describe("expiryStatus", () => {
  it.each([
    [null, "none", "No use-by date"],
    ["2026-12-07", "expired", "Expired 3 days ago"],
    ["2026-12-09", "expired", "Expired yesterday"],
    ["2026-12-10", "today", "Use today"],
    ["2026-12-11", "soon", "Use by tomorrow"],
    ["2026-12-13", "soon", "3 days left"],
    ["2026-12-14", "fresh", "Good until 14 Dec"],
  ])("%s -> %s", (expiresAt, status, label) => {
    expect(expiryStatus(expiresAt, TODAY)).toMatchObject({ status, label });
  });

  it("has short wording for lists", () => {
    expect([-1, 0, 1, 3].map(daysLeftLabel)).toEqual(["past its date", "today", "tomorrow", "3 days"]);
  });
});

describe("sorting and grouping a pantry", () => {
  const items = [
    { id: 1, name: "Rice", expiresAt: null },
    { id: 2, name: "Yogurt", expiresAt: "2026-12-20" },
    { id: 3, name: "Spinach", expiresAt: "2026-12-11" },
    { id: 4, name: "Milk", expiresAt: "2026-12-08" },
    { id: 5, name: "Salt", expiresAt: null },
    { id: 6, name: "Chicken", expiresAt: "2026-12-10" },
  ];

  it("puts the soonest use-by first and undated items last, in their order", () => {
    expect(sortByExpiry(items, TODAY).map((i) => i.name)).toEqual([
      "Milk",
      "Chicken",
      "Spinach",
      "Yogurt",
      "Rice",
      "Salt",
    ]);
  });

  it("splits out what to use up and what is past its date", () => {
    const { expired, expiringSoon } = groupByUrgency(items, TODAY);
    expect(expired).toEqual([{ id: 4, name: "Milk", expiresAt: "2026-12-08", daysLeft: -2 }]);
    expect(expiringSoon.map((i) => [i.name, i.daysLeft])).toEqual([
      ["Chicken", 0],
      ["Spinach", 1],
    ]);
  });
});

describe("rankUseItUp", () => {
  it("keeps only real expiring items, spelled as in the pantry, and ranks by them", () => {
    const ranked = rankUseItUp(
      [
        { title: "Fried Rice", matchPercentage: 95, usesExpiring: [] },
        { title: "Spinach Omelette", matchPercentage: 80, usesExpiring: ["spinach", "Eggs"] },
        { title: "Saag Chicken", matchPercentage: 85, usesExpiring: ["Spinach", "CHICKEN", "chicken"] },
        { title: "Toast", matchPercentage: 90 },
      ],
      ["Spinach", "Chicken"]
    );
    expect(ranked.map((r) => [r.title, r.usesExpiring])).toEqual([
      ["Saag Chicken", ["Spinach", "Chicken"]],
      ["Spinach Omelette", ["Spinach"]],
      ["Fried Rice", []],
      ["Toast", []],
    ]);
  });

  it("leaves the AI's order alone when nothing is expiring", () => {
    const ranked = rankUseItUp(
      [
        { title: "A", matchPercentage: 90, usesExpiring: ["Made up"] },
        { title: "B", matchPercentage: 90 },
      ],
      []
    );
    expect(ranked.map((r) => [r.title, r.usesExpiring])).toEqual([
      ["A", []],
      ["B", []],
    ]);
  });
});
