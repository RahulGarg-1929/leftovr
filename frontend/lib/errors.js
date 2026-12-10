import * as Sentry from "@sentry/nextjs";

// Next.js hides the message of any error thrown from a Server Action in
// production builds (users would only see "An error occurred in the Server
// Components render..."). So actions catch their errors and return
// { success: false, error } instead, and only messages from UserError are
// shown as-is. Anything else is logged, reported to Sentry and replaced with a
// generic message.
// `details` (e.g. { limitReached: true }) are passed on to the page.
export class UserError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "UserError";
    this.details = details;
  }
}

export function actionError(error, fallback = "Something went wrong. Please try again.") {
  console.error(error);

  if (error instanceof UserError) {
    return { ...error.details, success: false, error: error.message };
  }

  // A returned error never reaches Next.js's error handling, so report it here
  Sentry.captureException(error);
  return { success: false, error: fallback };
}

// Logs an AI answer we couldn't use (bad JSON, missing fields) and reports it
// to Sentry with the start of the answer, so prompt problems show up.
export function reportBadAiAnswer(message, text) {
  console.error(`${message}:`, text);
  Sentry.captureMessage(message, {
    level: "warning",
    extra: { answer: String(text ?? "").slice(0, 2000) },
  });
}
