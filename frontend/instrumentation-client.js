import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./sentry.shared";

Sentry.init({
  ...sentryOptions,
  // Send browser events through our own server so ad blockers don't drop them
  tunnel: true,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
