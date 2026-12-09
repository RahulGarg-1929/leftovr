// Retries a Gemini call when Google is briefly overloaded (503) or rate-limiting (429).
// Errors are turned into short messages that are safe to show users; the full
// Google error is logged on the server.
export async function withGeminiRetry(fn, { retries = 2, delayMs = 1500 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const message = error?.message || "";
      const temporary = /\[(503|429)[^\]]*\]/.test(message);
      // A daily quota won't recover within a few seconds, so don't retry it
      const dailyQuota = /\[429[^\]]*\]/.test(message) && /per day/i.test(message);

      if (temporary && !dailyQuota && attempt < retries) {
        console.warn(`⏳ Gemini busy, retrying (${attempt + 1}/${retries})...`);
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
        continue;
      }

      if (temporary) {
        console.error("Gemini unavailable:", message);
        throw new Error(
          dailyQuota
            ? "Our AI has reached its daily limit. Please try again tomorrow."
            : "Our AI is busy right now. Please try again in a minute."
        );
      }
      throw error;
    }
  }
}
