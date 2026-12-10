import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./sentry.shared";

Sentry.init({
  ...sentryOptions,
  // Forwards the browser's error reports, which go through our own server
  // (`tunnel: true` in instrumentation-client.js) so ad blockers don't drop them
  integrations: [Sentry.serveTunnelIntegration()],
});
