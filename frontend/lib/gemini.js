import { GoogleGenerativeAI } from "@google/generative-ai";
import * as Sentry from "@sentry/nextjs";
import { UserError } from "@/lib/errors";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Models to try, in order, all on the same Google AI Studio key.
// Gemma 4 has a much larger free-tier daily allowance than the Gemini models,
// so it goes first; Gemini Flash-Lite is the fallback when Gemma is busy.
const MODELS = [
  { name: "gemma-4-26b-a4b-it", config: { thinkingConfig: { thinkingLevel: "minimal" } } },
  { name: "gemma-4-31b-it", config: { thinkingConfig: { thinkingLevel: "minimal" } } },
  { name: "gemini-2.5-flash-lite", config: {} },
];

export const isTemporary = (message) => /\[(503|429)[^\]]*\]/.test(message);
export const isDailyQuota = (message) => /\[429[^\]]*\]/.test(message) && /per day/i.test(message);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Returns the model's answer text, without any "thinking" parts.
export function answerText(response) {
  const parts = response.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("");
}

// Generates text from a prompt (a string, or an array of text and image parts).
// Retries briefly when a model is overloaded, then falls back to the next model.
// When every model is busy or out of quota, throws a UserError with a short
// message that is safe to show users; other Google errors are thrown as-is.
export async function generateText(input, { retries = 1, delayMs = 1500 } = {}) {
  let sawDailyQuota = false;

  for (const { name, config } of MODELS) {
    const model = genAI.getGenerativeModel({ model: name, generationConfig: config });

    for (let attempt = 0; ; attempt++) {
      try {
        const result = await model.generateContent(input);
        const text = answerText(result.response);
        if (text) return text;
        throw new Error(`[503] ${name} returned an empty answer`);
      } catch (error) {
        const message = error?.message || "";
        if (!isTemporary(message)) throw error;

        if (isDailyQuota(message)) {
          sawDailyQuota = true;
          console.warn(`⏳ ${name} is out of daily quota, trying the next model...`);
          break;
        }
        if (attempt >= retries) {
          console.warn(`⏳ ${name} is busy, trying the next model...`, message.slice(0, 200));
          break;
        }
        console.warn(`⏳ ${name} busy, retrying (${attempt + 1}/${retries})...`);
        await sleep(delayMs * (attempt + 1));
      }
    }
  }

  // Users get a friendly message, but we want to know how often this happens
  Sentry.captureMessage(
    sawDailyQuota ? "AI daily quota used up on every model" : "AI busy on every model",
    "warning"
  );

  throw new UserError(
    sawDailyQuota
      ? "Our AI has reached its daily limit. Please try again tomorrow."
      : "Our AI is busy right now. Please try again in a minute."
  );
}
