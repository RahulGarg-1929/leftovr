import { CalendarPlus, Hourglass } from "lucide-react";
import { expiryStatus } from "@/lib/expiry";
import { cn } from "@/lib/utils";

// Colours per status. Saffron is fixed (same in both themes); red, brand and
// ink flip in dark mode, so every pairing stays readable.
const STATUS_STYLES = {
  expired: "bg-red-50 text-red-600 border-red-200",
  today: "bg-saffron-400 text-forest-950 border-saffron-500",
  soon: "bg-saffron-400/20 text-ink-900 border-saffron-400/70",
  fresh: "bg-brand-50 text-brand-700 border-brand-200",
};

// Card border for items that need attention
export const CARD_ACCENT = {
  expired: "border-red-200",
  today: "border-saffron-400 ring-1 ring-saffron-400/60",
  soon: "border-saffron-400/70",
};

// Small pill showing how long an item has left, e.g. "2 days left"
export default function ExpiryBadge({ expiresAt, today, onAddDate, className }) {
  const { status, label } = expiryStatus(expiresAt, today);

  if (status === "none") {
    if (!onAddDate) return null;
    return (
      <button
        type="button"
        onClick={onAddDate}
        className={cn(
          "inline-flex items-center gap-1 text-xs text-ink-500 hover:text-brand-700 transition-colors",
          className
        )}
      >
        <CalendarPlus className="w-3.5 h-3.5" />
        Add use-by date
      </button>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STATUS_STYLES[status],
        className
      )}
    >
      {status === "today" ? (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full rounded-full bg-forest-950/60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-forest-950" />
        </span>
      ) : (
        status !== "fresh" && <Hourglass className="w-3 h-3" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}
