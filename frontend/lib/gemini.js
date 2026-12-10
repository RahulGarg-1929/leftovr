import { GoogleGenerativeAI } from "@google/generative-ai";
import * as Sentry from "@sentry/nextjs";
import { UserError } from "@/lib/errors";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Models to try, in order, all on the same Google AI Studio key.
// Gemma 4 has a much larger free-tier daily allowance than the Gemini models,
// so it goes first; Gemini Flash-Lite is the fallback when Gemma is busy.
//
// Gemma usually answers in 7-10 seconds, but when it's busy a request can hang
// for over a minute. So each model gets `patienceMs` to answer before we also
// ask the next one; whichever answers first wins and the others are cancelled.
export const MODELS = [
  {
    name: "gemma-4-26b-a4b-it",
    config: { thinkingConfig: { thinkingLevel: "minimal" } },
    patienceMs: 10_000,
  },
  {
    name: "gemma-4-31b-it",
    config: { thinkingConfig: { thinkingLevel: "minimal" } },
    patienceMs: 8_000,
  },
  { name: "gemini-2.5-flash-lite", config: {}, patienceMs: Infinity },
];

// A single request is given up after this long and counts as "busy"
const ATTEMPT_TIMEOUT_MS = 30_000;
// Users get an answer (or a "try again" message) within this time
const TOTAL_TIMEOUT_MS = 45_000;

export const isTemporary = (message) => /\[(503|429)[^\]]*\]/.test(message);
export const isDailyQuota = (message) => /\[429[^\]]*\]/.test(message) && /per day/i.test(message);

// Waits `ms`, or less if `signal` is aborted first
const sleep = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });

// Returns the model's answer text, without any "thinking" parts.
export function answerText(response) {
  const parts = response.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("");
}

// Why a model gave no answer: "busy", "daily-quota", "stopped" (we cancelled
// it), or "fatal" (a real error, e.g. a bad image, that every model would hit)
class ModelFailure extends Error {
  constructor(kind, cause) {
    super(kind);
    this.kind = kind;
    this.cause = cause;
  }
}

// Asks one model, retrying it briefly if it's overloaded. Resolves with the
// answer text or rejects with a ModelFailure.
async function askModel({ name, config }, input, { retries, delayMs, attemptTimeoutMs, signal }) {
  const model = genAI.getGenerativeModel({ model: name, generationConfig: config });

  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw new ModelFailure("stopped");

    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), attemptTimeoutMs);
    let message;
    try {
      const result = await model.generateContent(input, {
        signal: AbortSignal.any([signal, timeout.signal]),
      });
      const text = answerText(result.response);
      if (text) return text;
      message = `[503] ${name} returned an empty answer`;
    } catch (error) {
      if (signal.aborted) throw new ModelFailure("stopped");
      message = timeout.signal.aborted
        ? `[503] ${name} timed out after ${attemptTimeoutMs / 1000}s`
        : error?.message || "";
      if (!isTemporary(message)) throw new ModelFailure("fatal", error);
    } finally {
      clearTimeout(timer);
    }

    if (isDailyQuota(message)) {
      console.warn(`⏳ ${name} is out of daily quota, trying the next model...`);
      throw new ModelFailure("daily-quota");
    }
    if (attempt >= retries) {
      console.warn(`⏳ ${name} is busy, trying the next model...`, message.slice(0, 200));
      throw new ModelFailure("busy");
    }
    console.warn(`⏳ ${name} busy, retrying (${attempt + 1}/${retries})...`);
    await sleep(delayMs * (attempt + 1), signal);
  }
}

// Generates text from a prompt (a string, or an array of text and image parts).
// Starts with the first model; when a model fails, or is slower than its
// `patienceMs`, the next model is asked too, and the first answer wins.
// When every model is busy, out of quota or too slow, throws a UserError with
// a short message that is safe to show users; other Google errors are thrown
// as-is.
export async function generateText(
  input,
  {
    retries = 1,
    delayMs = 1500,
    attemptTimeoutMs = ATTEMPT_TIMEOUT_MS,
    totalTimeoutMs = TOTAL_TIMEOUT_MS,
    models = MODELS,
  } = {}
) {
  // Aborted when we have an answer (cancels the slower models) or run out of time
  const stop = new AbortController();
  const failures = [];
  let outOfTime = false;
  let deadline;
  let hedgeTimer;

  const answer = new Promise((resolve, reject) => {
    let started = 0;
    let settled = 0;

    const startNextModel = () => {
      clearTimeout(hedgeTimer);
      if (stop.signal.aborted || started >= models.length) return;

      const model = models[started++];
      if (started < models.length && Number.isFinite(model.patienceMs)) {
        hedgeTimer = setTimeout(() => {
          console.warn(`⏳ ${model.name} is slow, asking the next model too...`);
          startNextModel();
        }, model.patienceMs);
      }

      askModel(model, input, { retries, delayMs, attemptTimeoutMs, signal: stop.signal }).then(
        resolve,
        (failure) => {
          settled++;
          if (failure.kind === "fatal") return reject(failure.cause);
          failures.push(failure.kind);
          if (started < models.length) startNextModel();
          else if (settled === started) reject(null); // every model failed
        }
      );
    };

    deadline = setTimeout(() => {
      outOfTime = true;
      reject(null);
    }, totalTimeoutMs);
    startNextModel();
  });

  try {
    return await answer;
  } catch (error) {
    if (error) throw error;
  } finally {
    clearTimeout(deadline);
    clearTimeout(hedgeTimer);
    stop.abort();
  }

  // Users get a friendly message, but we want to know how often this happens
  const allDailyQuota =
    !outOfTime && failures.length > 0 && failures.every((kind) => kind === "daily-quota");
  Sentry.captureMessage(
    allDailyQuota
      ? "AI daily quota used up on every model"
      : outOfTime
        ? "AI too slow on every model"
        : "AI busy on every model",
    "warning"
  );

  throw new UserError(
    allDailyQuota
      ? "Our AI has reached its daily limit. Please try again tomorrow."
      : "Our AI is busy right now. Please try again in a minute."
  );
}
