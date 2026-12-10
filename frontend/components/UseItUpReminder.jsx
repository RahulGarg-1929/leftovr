"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Hourglass } from "lucide-react";
import { getUseItUpItems } from "@/actions/pantry.actions";
import { daysLeftLabel, groupByUrgency, localDateString } from "@/lib/expiry";

// Dashboard nudge when pantry food is about to go off. Loads after the page
// so it never slows the dashboard down, and stays hidden if there's nothing
// to use up (or the check fails).
export default function UseItUpReminder() {
  const [urgent, setUrgent] = useState(null);

  useEffect(() => {
    let active = true;
    const today = localDateString();
    getUseItUpItems({ today })
      .then((result) => {
        if (active && result?.success) setUrgent(groupByUrgency(result.items, today));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!urgent) return null;
  const { expiringSoon, expired } = urgent;
  if (expiringSoon.length === 0 && expired.length === 0) return null;

  const first = expiringSoon.slice(0, 3);
  const more = expiringSoon.length - first.length;

  return (
    <Link
      href="/pantry"
      className="animate-rise group mb-10 flex items-center gap-4 rounded-3xl border border-saffron-400/70 bg-saffron-400/10 p-4 md:p-5 transition-all duration-300 hover:border-saffron-400 hover:shadow-lg hover:shadow-saffron-500/10"
    >
      <div className="bg-saffron-400 text-forest-950 p-2.5 rounded-2xl shrink-0 -rotate-6 transition-transform duration-300 group-hover:rotate-0">
        <Hourglass className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-ink-900">
          {expiringSoon.length > 0 ? "Use it up" : "Check your pantry"}
        </p>
        <p className="text-sm text-ink-600 font-light truncate">
          {expiringSoon.length > 0
            ? first.map((item) => `${item.name} (${daysLeftLabel(item.daysLeft)})`).join(", ") +
              (more > 0 ? ` and ${more} more` : "") +
              " should be cooked soon."
            : `${expired.length} ${expired.length === 1 ? "item is" : "items are"} past the use-by date.`}
        </p>
      </div>
      <ArrowRight className="w-5 h-5 text-ink-500 shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
