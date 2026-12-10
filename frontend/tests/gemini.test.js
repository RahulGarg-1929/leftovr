import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake Google AI SDK: each model name maps to a list of results to return in
// order (an Error to throw, or a response object)
const plan = {};
const calls = [];
vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel({ model, generationConfig }) {
      return {
        generateContent: async (input, options) => {
          const call = { model, generationConfig, input, cancelled: false };
          calls.push(call);
          let next = (plan[model] || []).shift();
          if (!next) throw new Error(`[500] no fake result for ${model}`);
          if (next.afterMs !== undefined) {
            // A slow answer: arrives after `afterMs`, unless cancelled first
            const signal = options?.signal;
            await new Promise((resolve, reject) => {
              const timer = setTimeout(resolve, next.afterMs);
              signal?.addEventListener("abort", () => {
                clearTimeout(timer);
                call.cancelled = true;
                reject(new Error("Request aborted when fetching: This operation was aborted"));
              });
            });
            next = next.result;
          }
          if (next instanceof Error) throw next;
          return next;
        },
      };
    }
  },
}));

const sentry = vi.hoisted(() => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => sentry);

const { generateText, answerText, isTemporary, isDailyQuota, MODELS } = await import("@/lib/gemini");
const { UserError } = await import("@/lib/errors");

const answer = (...parts) => ({ response: { candidates: [{ content: { parts } }] } });
const busy = () => new Error("[GoogleGenerativeAI Error]: [503 Service Unavailable] The model is overloaded.");
const minuteQuota = () => new Error("[429 Too Many Requests] Quota exceeded for requests per minute");
const dayQuota = () => new Error("[429 Too Many Requests] Quota exceeded for metric: generate_content_free_tier_requests, limit: 20 per day");
const fast = { delayMs: 0 };
const slow = (afterMs, result) => ({ afterMs, result });
const hang = () => slow(60_000);
// The real models, but impatient: each waits 50ms before asking the next one
const impatient = MODELS.map((m) => ({
  ...m,
  patienceMs: Number.isFinite(m.patienceMs) ? 50 : m.patienceMs,
}));

beforeEach(() => {
  for (const key of Object.keys(plan)) delete plan[key];
  calls.length = 0;
  sentry.captureMessage.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("error classifiers", () => {
  it("treats 503 and 429 as temporary", () => {
    expect(isTemporary(busy().message)).toBe(true);
    expect(isTemporary(minuteQuota().message)).toBe(true);
    expect(isTemporary("[400 Bad Request] Invalid image")).toBe(false);
  });
  it("spots daily quota errors", () => {
    expect(isDailyQuota(dayQuota().message)).toBe(true);
    expect(isDailyQuota(minuteQuota().message)).toBe(false);
    expect(isDailyQuota(busy().message)).toBe(false);
  });
});

describe("answerText", () => {
  it("skips thinking parts", () => {
    expect(answerText(answer({ text: "hmm", thought: true }, { text: "OK" }).response)).toBe("OK");
  });
  it("joins answer parts and handles empty responses", () => {
    expect(answerText(answer({ text: "a" }, { text: "b" }).response)).toBe("ab");
    expect(answerText({})).toBe("");
  });
});

describe("generateText", () => {
  it("uses Gemma 4 first, with minimal thinking", async () => {
    plan["gemma-4-26b-a4b-it"] = [answer({ text: "hi" })];
    await expect(generateText("prompt", fast)).resolves.toBe("hi");
    expect(calls).toHaveLength(1);
    expect(calls[0].generationConfig.thinkingConfig.thinkingLevel).toBe("minimal");
    expect(calls[0].input).toBe("prompt");
  });

  it("retries a busy model once, then succeeds", async () => {
    plan["gemma-4-26b-a4b-it"] = [busy(), answer({ text: "second try" })];
    await expect(generateText("p", fast)).resolves.toBe("second try");
    expect(calls.map((c) => c.model)).toEqual(["gemma-4-26b-a4b-it", "gemma-4-26b-a4b-it"]);
  });

  it("falls back to the next model when one stays busy", async () => {
    plan["gemma-4-26b-a4b-it"] = [busy(), busy()];
    plan["gemma-4-31b-it"] = [answer({ text: "from 31b" })];
    await expect(generateText("p", fast)).resolves.toBe("from 31b");
  });

  it("skips a model that is out of daily quota without retrying it", async () => {
    plan["gemma-4-26b-a4b-it"] = [dayQuota()];
    plan["gemma-4-31b-it"] = [dayQuota()];
    plan["gemini-2.5-flash-lite"] = [answer({ text: "gemini" })];
    await expect(generateText("p", fast)).resolves.toBe("gemini");
    expect(calls).toHaveLength(3);
  });

  it("treats an empty answer as busy and moves on", async () => {
    plan["gemma-4-26b-a4b-it"] = [answer({ text: "", thought: true }), answer({ text: "" })];
    plan["gemma-4-31b-it"] = [answer({ text: "ok" })];
    await expect(generateText("p", fast)).resolves.toBe("ok");
    expect(sentry.captureMessage).not.toHaveBeenCalled();
  });

  it("says 'try again tomorrow' when every model is out of daily quota", async () => {
    plan["gemma-4-26b-a4b-it"] = [dayQuota()];
    plan["gemma-4-31b-it"] = [dayQuota()];
    plan["gemini-2.5-flash-lite"] = [dayQuota()];
    const error = await generateText("p", fast).catch((e) => e);
    expect(error).toBeInstanceOf(UserError);
    expect(error.message).toMatch(/daily limit.*tomorrow/i);
    expect(sentry.captureMessage).toHaveBeenCalledWith("AI daily quota used up on every model", "warning");
  });

  it("says 'try again in a minute' when every model is busy", async () => {
    plan["gemma-4-26b-a4b-it"] = [busy(), busy()];
    plan["gemma-4-31b-it"] = [minuteQuota(), minuteQuota()];
    plan["gemini-2.5-flash-lite"] = [busy(), busy()];
    const error = await generateText("p", fast).catch((e) => e);
    expect(error).toBeInstanceOf(UserError);
    expect(error.message).toMatch(/busy.*minute/i);
    expect(sentry.captureMessage).toHaveBeenCalledWith("AI busy on every model", "warning");
  });

  it("doesn't retry other errors (e.g. a bad image)", async () => {
    plan["gemma-4-26b-a4b-it"] = [new Error("[400 Bad Request] Unable to process input image")];
    const error = await generateText("p", fast).catch((e) => e);
    expect(error).not.toBeInstanceOf(UserError);
    expect(error.message).toMatch(/400/);
    expect(calls).toHaveLength(1);
  });

  it("asks the next model too when one is slow, and takes the first answer", async () => {
    plan["gemma-4-26b-a4b-it"] = [slow(500, answer({ text: "late" }))];
    plan["gemma-4-31b-it"] = [answer({ text: "quick" })];
    await expect(generateText("p", { ...fast, models: impatient })).resolves.toBe("quick");
    expect(calls.map((c) => c.model)).toEqual(["gemma-4-26b-a4b-it", "gemma-4-31b-it"]);
    expect(calls[0].cancelled).toBe(true); // the slow request is cancelled
  });

  it("still takes a slow model's answer if it arrives first", async () => {
    plan["gemma-4-26b-a4b-it"] = [slow(100, answer({ text: "first" }))];
    plan["gemma-4-31b-it"] = [slow(400, answer({ text: "second" }))];
    plan["gemini-2.5-flash-lite"] = [slow(400, answer({ text: "third" }))];
    await expect(generateText("p", { ...fast, models: impatient })).resolves.toBe("first");
  });

  it("gives up on a request that hangs, and moves on", async () => {
    plan["gemma-4-26b-a4b-it"] = [hang()];
    plan["gemma-4-31b-it"] = [answer({ text: "ok" })];
    const result = await generateText("p", { ...fast, retries: 0, attemptTimeoutMs: 50 });
    expect(result).toBe("ok");
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("gemma-4-26b-a4b-it is busy"),
      expect.stringContaining("timed out")
    );
  });

  it("says 'busy' when no model answers in time", async () => {
    plan["gemma-4-26b-a4b-it"] = [hang()];
    plan["gemma-4-31b-it"] = [hang()];
    plan["gemini-2.5-flash-lite"] = [hang()];
    const started = Date.now();
    const error = await generateText("p", { ...fast, models: impatient, totalTimeoutMs: 300 }).catch((e) => e);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(error).toBeInstanceOf(UserError);
    expect(error.message).toMatch(/busy.*minute/i);
    expect(sentry.captureMessage).toHaveBeenCalledWith("AI too slow on every model", "warning");
    expect(calls.every((c) => c.cancelled)).toBe(true);
  });
});
