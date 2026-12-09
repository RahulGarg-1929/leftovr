import { describe, expect, it, vi } from "vitest";
import { UserError, actionError } from "@/lib/errors";

describe("actionError", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  it("passes on UserError messages and details", () => {
    const result = actionError(new UserError("Limit reached", { limitReached: true }));
    expect(result).toEqual({ success: false, error: "Limit reached", limitReached: true });
  });

  it("hides the message of unexpected errors", () => {
    const result = actionError(new Error('relation "users" does not exist'), "Failed to load");
    expect(result).toEqual({ success: false, error: "Failed to load" });
  });

  it("has a default message", () => {
    expect(actionError(new Error("boom")).error).toMatch(/something went wrong/i);
  });

  it("details can't override success or error", () => {
    const result = actionError(new UserError("Nope", { success: true, error: "x" }));
    expect(result).toMatchObject({ success: false, error: "Nope" });
  });
});
