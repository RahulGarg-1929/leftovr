import { withSentryConfig } from "@sentry/nextjs/config";

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsHmrCache: false, // defaults to true
    serverActions: {
      // Pantry photos are shrunk in the browser first; this leaves headroom
      // (Vercel rejects request bodies over 4.5 MB anyway)
      bodySizeLimit: "4mb",
    },
  },
  async headers() {
    return [
      {
        // Browsers must always re-check the service worker so updates land fast
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.themealdb.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },
};

export default withSentryConfig(nextConfig, {
  // Source maps (readable stack traces in Sentry) upload only when these are
  // set in Vercel; without them the build still works, just without uploads.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  // Only print upload logs in CI and on Vercel
  silent: !process.env.CI,
});
