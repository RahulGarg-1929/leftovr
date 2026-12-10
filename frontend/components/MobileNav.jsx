"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, ChefHat, Home, Refrigerator } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/pantry", label: "Pantry", icon: Refrigerator },
  { href: "/pantry/recipes", label: "Cook", icon: ChefHat },
  { href: "/recipes", label: "Saved", icon: Bookmark },
];

// The most specific link that matches wins, so /pantry/recipes lights up
// "Cook" rather than "Pantry"
function activeHref(pathname) {
  return LINKS.map((link) => link.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

// Bottom tab bar for signed-in users on phones, where the header only has
// room for the logo and buttons. Hidden from md up (the header has the links).
export default function MobileNav() {
  const pathname = usePathname() ?? "";
  const active = activeHref(pathname);

  return (
    <>
      {/* Keeps the footer clear of the bar */}
      <div className="h-20 md:hidden" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-ink-50/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const isActive = href === active;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors",
                    isActive ? "text-brand-700" : "text-ink-500 hover:text-ink-900"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                      isActive && "bg-brand-100"
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
