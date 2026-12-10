"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, PartyPopper, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addSamplePantry } from "@/actions/onboarding.actions";
import { CHECKLIST_DONE_SEEN_COOKIE, CHECKLIST_HIDDEN_COOKIE } from "@/lib/onboarding";
import { localDateString } from "@/lib/expiry";
import { cn } from "@/lib/utils";

// Set in the browser (not by a server action, which would refresh the page
// and whisk the "all set" message away); the dashboard reads it on the server
function rememberHidden(finished) {
  const name = finished ? CHECKLIST_DONE_SEEN_COOKIE : CHECKLIST_HIDDEN_COOKIE;
  document.cookie = `${name}=1; path=/; max-age=31536000; samesite=lax`;
}

// The dashboard's "Get started" checklist for new users. Steps tick off as
// they're done (worked out on the server), "Hide" puts it away for good, and
// once everything is done it says so one last time and then disappears.
export default function GettingStarted({ checklist }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [addingSample, startAddingSample] = useTransition();
  const { steps, doneCount, total, complete } = checklist;

  // Finished: this is the last time it shows, so remember that right away
  useEffect(() => {
    if (complete) rememberHidden(true);
  }, [complete]);

  if (hidden) return null;

  const hide = () => {
    setHidden(true);
    rememberHidden(complete);
  };

  const trySample = () =>
    startAddingSample(async () => {
      const result = await addSamplePantry({ today: localDateString() });
      if (result?.success) {
        toast.success(result.message);
        router.push("/pantry");
      } else {
        toast.error(result?.error ?? "Couldn't add the sample pantry. Please try again.");
      }
    });

  if (complete) {
    return (
      <section
        aria-label="Get started"
        className="animate-rise mb-10 flex items-center gap-4 rounded-3xl border border-brand-200 bg-brand-50 p-5"
      >
        <div className="shrink-0 rounded-2xl bg-saffron-400 p-2.5 text-forest-950 -rotate-6">
          <PartyPopper className="size-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <p className="font-bold text-ink-900">You&apos;re all set!</p>
          <p className="text-sm font-light text-ink-600">
            Pantry stocked, recipe ideas found and a favourite saved. Happy cooking.
          </p>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-label="Close"
          className="rounded-full p-2 text-ink-500 transition-colors hover:bg-brand-100 hover:text-ink-900"
        >
          <X className="size-4" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="getting-started-title"
      className="animate-rise delay-1 mb-10 rounded-3xl border border-ink-200 bg-surface p-5 md:p-7 shadow-sm"
    >
      <div className="mb-5 flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand-700">
            New here?
          </p>
          <h2 id="getting-started-title" className="text-2xl md:text-3xl font-bold text-ink-900">
            Get started with Leftovr
          </h2>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <span className="whitespace-nowrap text-sm font-semibold text-ink-600">
            {doneCount} of {total} done
          </span>
          <button
            type="button"
            onClick={hide}
            className="rounded-full px-3 py-1.5 text-sm text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900"
          >
            Hide
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="mb-6 h-2 overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-label="Getting started progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={doneCount}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-brand-500 to-saffron-400 transition-[width] duration-700"
          style={{ width: `${Math.max(4, (doneCount / total) * 100)}%` }}
        />
      </div>

      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.id}
            data-step={step.id}
            data-done={step.done}
            className={cn(
              "flex flex-col rounded-2xl border p-4 transition-colors",
              step.done && "border-brand-200 bg-brand-50/60",
              step.current && "border-brand-400 bg-surface ring-2 ring-brand-400/25",
              !step.done && !step.current && "border-ink-200 bg-surface"
            )}
          >
            <div className="mb-2 flex items-center gap-3">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                  step.done
                    ? "bg-primary text-primary-foreground"
                    : step.current
                      ? "bg-saffron-400 text-forest-950"
                      : "bg-ink-100 text-ink-500"
                )}
              >
                {step.done ? <Check className="size-4" aria-label="Done" /> : index + 1}
              </span>
              <h3
                className={cn(
                  "font-bold",
                  step.done ? "text-ink-500 line-through decoration-brand-400" : "text-ink-900"
                )}
              >
                {step.title}
              </h3>
            </div>
            <p className="mb-4 flex-1 text-sm font-light text-ink-600">{step.description}</p>

            {step.current && (
              <div className="flex flex-wrap items-center gap-2">
                <Link href={step.href}>
                  <Button size="sm" className="group rounded-full bg-primary hover:bg-primary-hover text-primary-foreground gap-1.5">
                    {step.cta}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Button>
                </Link>
                {step.id === "pantry" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={trySample}
                    disabled={addingSample}
                    className="rounded-full border-saffron-400 bg-saffron-400/10 text-ink-900 hover:bg-saffron-400/25 gap-1.5"
                  >
                    {addingSample ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4 text-saffron-500" />
                    )}
                    Try a sample pantry
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
