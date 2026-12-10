import React from "react";
import { Button } from "./ui/button";
import { Cookie, Refrigerator, Sparkles } from "lucide-react";
import Link from "next/link";
import { SignedIn, SignedOut, SignInButton, SignUpButton } from "@clerk/nextjs";
import HowToCookModal from "./HowToCookModal";
import PricingModal from "./PricingModal";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { checkUser } from "@/lib/checkUser";
import { Badge } from "./ui/badge";
import UserDropdown from "./UserDropdown";

export default async function Header() {
  const user = await checkUser();

  return (
    <header className="fixed top-0 w-full border-b border-ink-200 bg-ink-50/80 backdrop-blur-md z-50 supports-backdrop-filter:bg-ink-50/60">
      <nav className="container mx-auto px-4 h-16 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex items-center gap-2 group"
        >
          <Logo
            markClassName="size-8 sm:size-9 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
            textClassName="text-2xl sm:text-[1.7rem]"
          />
          <span className="sr-only">Leftovr home</span>
        </Link>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center space-x-8 text-sm font-medium text-ink-600">
          <Link
            href="/recipes"
            className="hover:text-brand-700 transition-colors flex gap-1.5 items-center"
          >
            <Cookie className="w-4 h-4" />
            My Recipes
          </Link>
          <Link
            href="/pantry"
            className="hover:text-brand-700 transition-colors flex gap-1.5 items-center"
          >
            <Refrigerator className="w-4 h-4" />
            My Pantry
          </Link>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-4">
          <HowToCookModal />
          <ThemeToggle />

          <SignedIn>
            {/* Pricing Modal with Built-in Trigger */}
            {user && (
              <PricingModal subscriptionTier={user.subscriptionTier}>
                <Badge
                  variant="outline"
                  className={`flex h-8 px-3 gap-1.5 rounded-full text-xs font-semibold transition-all ${
                    user.subscriptionTier === "pro"
                      ? "bg-linear-to-r from-forest-700 to-forest-500 text-saffron-200 border-none shadow-sm"
                      : "bg-ink-100 text-ink-600 border-ink-200 cursor-pointer hover:bg-brand-50 hover:text-brand-800 hover:border-brand-300"
                  }`}
                >
                  <Sparkles
                    className={`h-3 w-3 ${
                      user.subscriptionTier === "pro"
                        ? "text-saffron-300 fill-saffron-300/30"
                        : "text-ink-500"
                    }`}
                  />
                  <span>
                    {user.subscriptionTier === "pro" ? "Pro Chef" : "Free Plan"}
                  </span>
                </Badge>
              </PricingModal>
            )}

            <UserDropdown />
          </SignedIn>

          <SignedOut>
            <SignInButton mode="modal">
              <Button
                variant="ghost"
                className="text-ink-600 hover:text-brand-700 hover:bg-brand-50 font-medium px-2 sm:px-4"
              >
                Sign In
              </Button>
            </SignInButton>
            <SignUpButton mode="modal">
              <Button variant="primary" className="rounded-full px-4 sm:px-6">
                Get Started
              </Button>
            </SignUpButton>
          </SignedOut>
        </div>
      </nav>
    </header>
  );
}
