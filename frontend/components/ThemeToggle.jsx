"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { applyThemeColor } from "./theme-provider";

// The 8 sun rays, as [x1, y1, x2, y2] around the centre (12, 12)
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const p = (r) => [12 + r * Math.cos(a), 12 + r * Math.sin(a)];
  return [...p(8.2), ...p(10.2)].map((n) => +n.toFixed(2));
});

const REVEAL_MS = 800;

// Flips between light and dark. Until someone uses it, the site follows the
// device's own setting (next-themes "system").
//
// The new theme spreads out in a circle from this button (View Transitions
// API), while the sun tucks its rays away and turns into a crescent moon.
// Browsers without View Transitions, and people who ask for reduced motion,
// get an instant switch.
export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef(null);
  // useId can contain characters that break url(#id), so keep it plain
  const maskId = `theme-mask-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  // The theme is only known in the browser, so render a placeholder on the server
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    const root = document.documentElement;

    const apply = () => {
      // Swap the class ourselves so the browser's "after" snapshot is already
      // in the new theme; next-themes then saves the choice.
      root.classList.remove("light", "dark");
      root.classList.add(next);
      root.style.colorScheme = next;
      applyThemeColor(next);
      flushSync(() => setTheme(next));
    };

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!document.startViewTransition || reduceMotion) {
      apply();
      return;
    }

    // Circle grows from the middle of the button to the farthest corner
    const rect = buttonRef.current.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    root.classList.add("theme-transition");
    const transition = document.startViewTransition(apply);

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: REVEAL_MS,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
        // The page being covered dims a touch, so the reveal feels deeper
        root.animate(
          { filter: ["brightness(1)", "brightness(0.85)"] },
          {
            duration: REVEAL_MS,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            pseudoElement: "::view-transition-old(root)",
          }
        );
      })
      .catch(() => {});

    transition.finished.finally(() => root.classList.remove("theme-transition"));
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-theme-state={isDark ? "dark" : "light"}
      className="theme-toggle relative inline-flex size-9 items-center justify-center rounded-full border border-ink-200 bg-surface transition-[border-color,transform] hover:border-brand-300 active:scale-90 focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-toggle-icon size-5">
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle className="theme-toggle-bite" cx="30" cy="-4" r="4.6" fill="black" />
        </mask>
        <circle
          className="theme-toggle-core"
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          mask={`url(#${maskId})`}
        />
        <g
          className="theme-toggle-rays"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          {RAYS.map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>
      </svg>
    </button>
  );
}
