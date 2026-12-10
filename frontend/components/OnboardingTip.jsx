"use client";

import { useEffect, useId, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_PREFIX = "leftovr:tip:";

// Has this tip been dismissed on this device?
function isDismissed(id) {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + id) === "1";
  } catch {
    return false; // storage blocked: just show it
  }
}

function rememberDismissed(id) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + id, "1");
  } catch {
    // storage blocked: the tip comes back next visit, which is harmless
  }
}

// A one-time hint pointing at a feature that isn't obvious. It floats under
// its target (no layout shift), shows once per device, and goes away for good
// with "Got it", the close button or Escape. Wrap the target in it:
//
//   <OnboardingTip id="use-by" title="Use-by dates">...</OnboardingTip>
export default function OnboardingTip({ id, title, text, children, className, align = "left" }) {
  const [open, setOpen] = useState(false);
  const labelId = useId();

  // Decided after mount: the server can't see localStorage
  useEffect(() => {
    if (isDismissed(id)) return;
    const timer = setTimeout(() => setOpen(true), 400); // let the page settle first
    return () => clearTimeout(timer);
  }, [id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function dismiss() {
    rememberDismissed(id);
    setOpen(false);
  }

  return (
    <span className={cn("relative inline-flex", className)}>
      {children}
      {open && (
        <span
          role="note"
          aria-labelledby={labelId}
          data-onboarding-tip={id}
          className={cn(
            "animate-rise absolute top-full z-30 mt-3 block w-64 max-w-[calc(100vw-3rem)] rounded-2xl bg-forest-900 p-4 text-left text-sm text-white shadow-xl shadow-forest-950/30 ring-1 ring-white/10 dark:bg-forest-800 dark:ring-brand-400/40",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {/* Little arrow pointing at the target */}
          <span
            aria-hidden="true"
            className={cn(
              "absolute -top-1.5 size-3 rotate-45 bg-forest-900 dark:bg-forest-800",
              align === "right" ? "right-5" : "left-5"
            )}
          />
          <span className="relative flex items-start gap-2.5">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-saffron-300" aria-hidden="true" />
            <span className="block flex-1">
              <span id={labelId} className="block font-bold text-white">
                {title}
              </span>
              <span className="mt-1 block font-light leading-relaxed text-white/85">{text}</span>
              <button
                type="button"
                onClick={dismiss}
                className="mt-3 rounded-full bg-saffron-400 px-3 py-1 text-xs font-bold text-forest-950 transition-colors hover:bg-saffron-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-300"
              >
                Got it
              </button>
            </span>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close tip"
              className="-mr-1 -mt-1 rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
