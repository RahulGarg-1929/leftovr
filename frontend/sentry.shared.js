// Settings shared by the browser, server and edge Sentry setups.
// Sentry stays off until NEXT_PUBLIC_SENTRY_DSN is set, and it never runs in
// `next dev` or in tests, so local work doesn't send events.
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN) && process.env.NODE_ENV === "production",
  // "production" on the live site, "preview" on pull request deploys
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  // Trace 10% of requests: enough to spot slow pages, well inside the free plan
  tracesSampleRate: 0.1,
  // Don't attach IP addresses, cookies or request bodies to events
  sendDefaultPii: false,
};
