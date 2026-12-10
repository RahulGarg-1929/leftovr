import { describe, expect, it } from "vitest";
import { buildSamplePantry, onboardingChecklist, SAMPLE_PANTRY } from "@/lib/onboarding";
import { expiryStatus, groupByUrgency, pantrySignature, suggestShelfLifeDays } from "@/lib/expiry";

const TODAY = "2026-12-10";

describe("sample pantry", () => {
  const rows = buildSamplePantry(TODAY);

  it("has about ten everyday items, all marked as samples", () => {
    expect(rows.length).toBe(SAMPLE_PANTRY.length);
    expect(rows.length).toBeGreaterThanOrEqual(8);
    expect(rows.every((row) => row.isSample === true)).toBe(true);
    expect(new Set(rows.map((row) => row.name.toLowerCase())).size).toBe(rows.length);
  });

  it("dates items from today, leaving long-life staples undated", () => {
    expect(rows.find((row) => row.name === "Spinach").expiresAt).toBe("2026-12-11");
    expect(rows.find((row) => row.name === "Rice").expiresAt).toBeNull();
  });

  it("has a few items close to their date, so the demo shows 'Use it up'", () => {
    const { expiringSoon, expired } = groupByUrgency(rows, TODAY);
    expect(expired).toEqual([]);
    expect(expiringSoon.length).toBeGreaterThanOrEqual(2);
    expect(expiringSoon.length).toBeLessThanOrEqual(4);
  });

  it("never gives a fresh item more time than it usually keeps", () => {
    for (const { name, days } of SAMPLE_PANTRY) {
      const typical = suggestShelfLifeDays(name);
      if (days === null) expect(typical).toBeNull();
      else if (typical) expect(days).toBeLessThanOrEqual(typical);
    }
  });

  it("only dates fresh food that shows a status", () => {
    for (const row of rows.filter((r) => r.expiresAt)) {
      expect(expiryStatus(row.expiresAt, TODAY).status).not.toBe("none");
    }
  });
});

describe("onboardingChecklist", () => {
  it("starts with the pantry step for a brand new user", () => {
    const list = onboardingChecklist({});
    expect(list).toMatchObject({ doneCount: 0, total: 3, complete: false });
    expect(list.steps.map((s) => s.id)).toEqual(["pantry", "ideas", "saved"]);
    expect(list.steps.map((s) => s.current)).toEqual([true, false, false]);
  });

  it("ticks off done steps and moves on to the next one", () => {
    const list = onboardingChecklist({ pantry: true });
    expect(list.doneCount).toBe(1);
    expect(list.steps.map((s) => [s.done, s.current])).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
  });

  it("points at the first unfinished step even if a later one is done", () => {
    const list = onboardingChecklist({ pantry: true, saved: true });
    expect(list.steps.find((s) => s.current).id).toBe("ideas");
    expect(list.doneCount).toBe(2);
  });

  it("is complete when all three are done", () => {
    const list = onboardingChecklist({ pantry: true, ideas: true, saved: true });
    expect(list).toMatchObject({ doneCount: 3, complete: true });
    expect(list.steps.some((s) => s.current)).toBe(false);
  });
});

describe("pantrySignature", () => {
  const items = [
    { name: "Eggs", expiresAt: "2026-12-20" },
    { name: "Rice", expiresAt: null },
  ];

  it("ignores order and letter case", () => {
    const reordered = [{ name: "rice", expiresAt: null }, { name: " EGGS ", expiresAt: "2026-12-20" }];
    expect(pantrySignature(reordered, TODAY)).toBe(pantrySignature(items, TODAY));
  });

  it("changes when food, a date or the day changes", () => {
    const base = pantrySignature(items, TODAY);
    expect(pantrySignature([...items, { name: "Milk", expiresAt: null }], TODAY)).not.toBe(base);
    expect(pantrySignature([{ ...items[0], expiresAt: "2026-12-21" }, items[1]], TODAY)).not.toBe(base);
    expect(pantrySignature(items, "2026-12-11")).not.toBe(base);
  });
});
