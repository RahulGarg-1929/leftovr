import { cn } from "@/lib/utils";

// Leftovr "Sprout Bowl" mark: a bowl with a fresh sprout, i.e. leftovers
// growing into a new meal. Colours come from the theme, so it adapts to dark mode.
export function LogoMark({ className }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d="M11 33H53A21 21 0 0 1 11 33Z" className="fill-brand-600" />
      <path
        d="M32.5 31C32.5 21 38.5 13.5 50 11.5C50 23 44 30 32.5 31Z"
        className="fill-saffron-500 dark:fill-saffron-400"
      />
      <path
        d="M31 31C27.5 24 21.5 20.5 14 20.5C15 28 21 31 31 31Z"
        className="fill-brand-500"
      />
    </svg>
  );
}

export default function Logo({ className, markClassName, textClassName }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <LogoMark className={cn("size-9", markClassName)} />
      <span
        className={cn(
          "font-display text-[1.7rem] leading-none font-extrabold tracking-tight text-ink-900",
          textClassName
        )}
      >
        leftovr
      </span>
    </span>
  );
}
