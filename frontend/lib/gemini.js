// Retries a Gemini call when Google is briefly overloaded (503) or rate-limiting (429)
export async function withGeminiRetry(fn, { retries = 2, delayMs = 1500 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const temporary = /\[(503|429)[^\]]*\]/.test(error?.message || "");
      if (!temporary || attempt >= retries) throw error;
      console.warn(`⏳ Gemini busy, retrying (${attempt + 1}/${retries})...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
}
