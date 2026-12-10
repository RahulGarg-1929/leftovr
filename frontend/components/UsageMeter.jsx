import { Sparkles } from "lucide-react";
import PricingModal from "@/components/PricingModal";
import { cn } from "@/lib/utils";

const LABELS = {
  pantry_scan: "photo scans",
  ai_recipes: "AI recipe ideas",
};

// "8 of 10 photo scans · 5 of 5 AI recipe ideas left this month", so Free
// users always know what they have left before they spend it.
// `usage` comes from getUsageSummary (lib/usage.js).
export default function UsageMeter({ usage, only, className }) {
  const kinds = (only ? [only] : Object.keys(LABELS)).filter((kind) => usage?.[kind]);
  if (kinds.length === 0) return null;

  if (kinds.every((kind) => usage[kind].unlimited)) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-3 rounded-3xl border border-ink-200 bg-surface px-4 py-3 text-sm",
          className
        )}
      >
        <Sparkles className="size-5 text-brand-600" aria-hidden="true" />
        <span>
          <span className="font-bold text-brand-600">∞</span>
          <span className="text-ink-500"> Unlimited AI on the Pro plan</span>
        </span>
      </div>
    );
  }

  return (
    <div
      data-usage-meter
      className={cn(
        "inline-flex flex-col items-start gap-y-1.5 sm:flex-row sm:flex-wrap sm:items-center gap-x-4 rounded-3xl border border-ink-200 bg-surface px-4 py-3 text-sm",
        className
      )}
    >
      <Sparkles className="hidden sm:block size-5 shrink-0 text-brand-600" aria-hidden="true" />
      {kinds.map((kind) => {
        const { left, limit } = usage[kind];
        const share = limit ? left / limit : 0;
        return (
          <span key={kind} className="inline-flex items-center gap-2">
            <span
              className="relative h-1.5 w-10 overflow-hidden rounded-full bg-ink-100"
              aria-hidden="true"
            >
              <span
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  share > 0.4 ? "bg-brand-500" : share > 0 ? "bg-saffron-400" : "bg-red-500"
                )}
                style={{ width: `${share * 100}%` }}
              />
            </span>
            <span className="text-ink-600">
              <span className="font-bold text-ink-900">
                {left} of {limit}
              </span>{" "}
              {LABELS[kind]}
            </span>
          </span>
        );
      })}
      <span className="inline-flex items-center gap-3">
        <span className="text-ink-500">left this month</span>
        <PricingModal>
          <span className="cursor-pointer font-semibold text-brand-700 underline-offset-4 hover:underline">
            Upgrade
          </span>
        </PricingModal>
      </span>
    </div>
  );
}
