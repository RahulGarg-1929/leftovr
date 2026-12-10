"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";

const noop = () => () => {};

// iPhone/iPad Safari has no install prompt, so we show how to do it by hand
function isIosBrowser() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return ios && !standalone;
}

// "Install app" link for the footer. Shows only when the browser can actually
// install Leftovr (Chrome, Edge, Samsung Internet...) or on iOS Safari.
export default function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const ios = useSyncExternalStore(noop, isIosBrowser, () => false);

  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault();
      setPromptEvent(event);
    };
    const onInstalled = () => setPromptEvent(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!promptEvent && !ios) return null;

  const handleClick = async () => {
    if (promptEvent) {
      promptEvent.prompt();
      await promptEvent.userChoice.catch(() => null);
      setPromptEvent(null);
    } else {
      setShowIosHint((open) => !open);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleClick}
        aria-expanded={promptEvent ? undefined : showIosHint}
        className="inline-flex items-center gap-2 rounded-full border border-brand-300 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800 transition-colors hover:bg-brand-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none"
      >
        <Download className="size-4" />
        Install the app
      </button>

      {showIosHint && (
        <div
          role="status"
          className="absolute bottom-full left-1/2 mb-3 w-64 -translate-x-1/2 rounded-2xl border border-ink-200 bg-surface p-4 text-left text-sm text-ink-700 shadow-lg md:left-auto md:right-0 md:translate-x-0"
        >
          <button
            type="button"
            onClick={() => setShowIosHint(false)}
            aria-label="Close"
            className="absolute right-2 top-2 rounded-full p-1 text-ink-500 hover:text-ink-900"
          >
            <X className="size-3.5" />
          </button>
          Tap <Share className="inline size-4 -mt-1 text-brand-700" aria-label="Share" />{" "}
          in Safari, then choose <strong className="text-ink-900">Add to Home Screen</strong>.
        </div>
      )}
    </div>
  );
}
