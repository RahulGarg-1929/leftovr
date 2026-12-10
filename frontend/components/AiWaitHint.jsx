"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// AI answers usually take a few seconds, but can take much longer when the
// free models are busy (lib/gemini.js then asks a backup model, and gives up
// after 45 seconds). Shows a short note once a wait gets long, so people
// know it's still working.
const HINTS = [
  { after: 8, text: "Taking a little longer than usual..." },
  { after: 18, text: "Our AI is busy right now, so we're asking a backup. Hang tight." },
  { after: 35, text: "Almost there. Thanks for waiting!" },
];

export default function AiWaitHint({ className }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000
    );
    return () => clearInterval(timer);
  }, []);

  const hint = HINTS.findLast((h) => seconds >= h.after);

  return (
    <p aria-live="polite" className={cn("min-h-5 text-sm", className)}>
      {hint?.text}
    </p>
  );
}
