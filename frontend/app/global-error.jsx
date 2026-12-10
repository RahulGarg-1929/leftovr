"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Shown when the root layout itself crashes. Reports the error to Sentry and
// offers a way back, since the normal header and footer can't render here.
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Something went wrong</h1>
          <p style={{ color: "#5f645e", margin: "0.75rem 0 1.5rem" }}>
            We&apos;ve been notified and will look into it.
          </p>
          <button
            onClick={() => reset()}
            style={{
              padding: "0.6rem 1.2rem",
              border: "none",
              borderRadius: "999px",
              background: "#05773b",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
