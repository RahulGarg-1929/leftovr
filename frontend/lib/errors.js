// Next.js hides the message of any error thrown from a Server Action in
// production builds (users would only see "An error occurred in the Server
// Components render..."). So actions catch their errors and return
// { success: false, error } instead, and only messages from UserError are
// shown as-is. Anything else is logged and replaced with a generic message.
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

  return { success: false, error: fallback };
}
