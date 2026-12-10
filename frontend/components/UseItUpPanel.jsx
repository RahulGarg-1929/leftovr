import Link from "next/link";
import { ArrowRight, Hourglass, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { daysLeftLabel } from "@/lib/expiry";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// "Use it up" alert at the top of the pantry: food that goes off in the next
// few days (with a shortcut to recipes that use it) and food past its date.
export default function UseItUpPanel({ expiringSoon, expired }) {
  if (expiringSoon.length === 0 && expired.length === 0) return null;

  return (
    <section
      aria-labelledby="use-it-up-heading"
      className="animate-rise mb-8 rounded-3xl border border-saffron-400/70 bg-saffron-400/10 p-5 md:p-6"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex items-start gap-4 flex-1">
          <div className="bg-saffron-400 text-forest-950 p-3 rounded-2xl shrink-0 -rotate-6">
            <Hourglass className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 id="use-it-up-heading" className="text-2xl font-bold text-ink-900">
              {expiringSoon.length > 0 ? "Use it up" : "Check these items"}
            </h2>
            <p className="text-ink-600 text-sm font-light mb-3">
              {expiringSoon.length > 0
                ? `${plural(expiringSoon.length, "item")} will go off in the next few days. Cook ${
                    expiringSoon.length === 1 ? "it" : "them"
                  } before ${expiringSoon.length === 1 ? "it goes" : "they go"} to waste.`
                : "These are past their use-by date. Check them before cooking, or remove them."}
            </p>

            {expiringSoon.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Expiring soon">
                {expiringSoon.map((item) => (
                  <li
                    key={item.id}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${
                      item.daysLeft === 0
                        ? "bg-saffron-400 border-saffron-500 text-forest-950"
                        : "bg-surface border-saffron-400/70 text-ink-900"
                    }`}
                  >
                    <span className="font-semibold">{item.name}</span>
                    <span className={item.daysLeft === 0 ? "text-forest-950/80" : "text-ink-500"}>
                      {daysLeftLabel(item.daysLeft)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {expired.length > 0 && expiringSoon.length > 0 && (
              <p className="mt-3 flex items-start gap-2 text-sm text-red-600">
                <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Past its date: {expired.map((item) => item.name).join(", ")}. Check before
                  using.
                </span>
              </p>
            )}
            {expired.length > 0 && expiringSoon.length === 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Past their use-by date">
                {expired.map((item) => (
                  <li
                    key={item.id}
                    className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-sm text-red-600"
                  >
                    <span className="font-semibold">{item.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {expiringSoon.length > 0 && (
          <Link href="/pantry/recipes" className="md:shrink-0">
            <Button className="w-full md:w-auto bg-primary hover:bg-primary-hover text-white gap-2 group">
              Find recipes that use them
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
          </Link>
        )}
      </div>
    </section>
  );
}
