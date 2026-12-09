import { afterEach, describe, expect, it, vi } from "vitest";
import { isMealDbMeal } from "@/lib/mealdb";

const respond = (body, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("isMealDbMeal", () => {
  it("matches a TheMealDB dish by name, ignoring case and extra spaces", async () => {
    vi.stubGlobal("fetch", respond({ meals: [{ strMeal: " Bubble & Squeak" }] }));
    expect(await isMealDbMeal("bubble  & squeak")).toBe(true);
    expect(fetch.mock.calls[0][0]).toContain("search.php?s=bubble%20%20%26%20squeak");
  });

  it("needs an exact name, not just a search hit", async () => {
    vi.stubGlobal("fetch", respond({ meals: [{ strMeal: "Chicken Curry" }] }));
    expect(await isMealDbMeal("Chicken")).toBe(false);
  });

  it("is false when nothing is found or TheMealDB is down", async () => {
    vi.stubGlobal("fetch", respond({ meals: null }));
    expect(await isMealDbMeal("Space Toast")).toBe(false);
    vi.stubGlobal("fetch", respond({}, 500));
    expect(await isMealDbMeal("Dal")).toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await isMealDbMeal("Dal")).toBe(false);
  });
});
