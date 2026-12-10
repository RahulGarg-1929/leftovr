import { describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => sentry);

const { UserError, actionError, reportBadAiAnswer } = await import("@/lib/errors");

describe("actionError", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  it("passes on UserError messages and details", () => {
    sentry.captureException.mockClear();
    const result = actionError(new UserError("Limit reached", { limitReached: true }));
    expect(result).toEqual({ success: false, error: "Limit reached", limitReached: true });
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it("hides the message of unexpected errors", () => {
    const error = new Error('relation "users" does not exist');
    const result = actionError(error, "Failed to load");
    expect(result).toEqual({ success: false, error: "Failed to load" });
    expect(sentry.captureException).toHaveBeenCalledWith(error);
  });

  it("has a default message", () => {
    expect(actionError(new Error("boom")).error).toMatch(/something went wrong/i);
  });

  it("details can't override success or error", () => {
    const result = actionError(new UserError("Nope", { success: true, error: "x" }));
    expect(result).toMatchObject({ success: false, error: "Nope" });
  });
});

describe("reportBadAiAnswer", () => {
  it("reports the start of the unusable answer to Sentry", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reportBadAiAnswer("Failed to parse AI response", "x".repeat(5000));
    const [message, context] = sentry.captureMessage.mock.calls.at(-1);
    expect(message).toBe("Failed to parse AI response");
    expect(context.level).toBe("warning");
    expect(context.extra.answer).toHaveLength(2000);
  });
});
