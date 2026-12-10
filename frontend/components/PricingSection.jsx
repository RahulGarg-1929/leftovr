import React from "react";
import { Check } from "lucide-react";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import { CheckoutButton } from "@clerk/nextjs/experimental";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import StartLink from "@/components/StartLink";

export default function PricingSection({ subscriptionTier = "free" }) {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-16">
        <h2 className="text-5xl md:text-6xl font-bold mb-4">Simple Pricing</h2>
        <p className="text-xl text-ink-600 font-light">
          Start for free. Upgrade to become a master chef.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {/* Free Plan */}
        <Card className="rounded-3xl border border-ink-200 bg-surface transition-shadow hover:shadow-lg">
          <CardHeader>
            <CardTitle className="text-3xl font-bold">Sous Chef</CardTitle>
            <div className="font-display text-5xl font-extrabold text-ink-900">
              $0
              <span className="text-lg font-normal text-ink-400">/mo</span>
            </div>
            <CardDescription className="text-ink-600 font-light text-base">
              Perfect for casual weekly cooks.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ul className="space-y-4">
              {[
                "10 pantry scans per month",
                "5 AI recipes per month",
                "Browse 60+ world cuisines",
                "Save recipes and download PDFs",
              ].map((item, i) => (
                <li key={i} className="flex gap-3 text-ink-700">
                  <Check className="h-5 w-5 shrink-0 mt-0.5 text-ink-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>

          <CardFooter className={"mt-auto"}>
            <StartLink className="block w-full">
              <Button
                variant="outline"
                className="w-full rounded-full border-2 border-ink-300 bg-transparent hover:border-ink-900 hover:bg-ink-900 hover:text-ink-50"
              >
                Get Started
              </Button>
            </StartLink>
          </CardFooter>
        </Card>

        {/* Pro Plan */}
        <Card className="relative overflow-hidden rounded-3xl border-2 border-brand-500 bg-brand-50 shadow-xl shadow-brand-900/10">
          <Badge className="absolute top-0 right-0 rounded-none rounded-bl-2xl bg-saffron-400 text-forest-950 font-bold uppercase tracking-wide border-none px-3 py-1">
            ALL FEATURES
          </Badge>

          <CardHeader>
            <CardTitle className="text-3xl font-bold text-brand-900">
              Head Chef
            </CardTitle>
            <div className="font-display text-5xl font-extrabold text-brand-700">
              $7.99
              <span className="text-lg font-normal text-brand-700">/mo</span>
            </div>
            <CardDescription className="text-brand-800 font-light text-base">
              For the serious home cook.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ul className="space-y-4">
              {[
                "Unlimited pantry scans",
                "Unlimited AI recipes",
                "Nutrition facts per serving",
                "Chef's tips and tricks",
                "Ingredient substitutions",
                "Everything in Sous Chef",
              ].map((item, i) => (
                <li key={i} className="flex gap-3 text-brand-950">
                  <Badge className="bg-primary p-1 rounded-full h-6 w-6 flex items-center justify-center border-none">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </Badge>
                  <span className="font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>

          <CardFooter>
            <SignedIn>
              <CheckoutButton
                planId="cplan_3BFa4LGCVrePJS0T4y3M4ADpXph"
                planPeriod="month"
                newSubscriptionRedirectUrl="/dashboard"
                checkoutProps={{
                  appearance: {
                    elements: {
                      drawerRoot: {
                        zIndex: 2000,
                      },
                    },
                  },
                }}
              >
                <Button
                  disabled={subscriptionTier === "pro"}
                  className="w-full rounded-full bg-primary hover:bg-primary-hover disabled:bg-primary/60 disabled:cursor-not-allowed text-primary-foreground"
                >
                  {subscriptionTier === "pro" ? "Subscribed" : "Subscribe Now"}
                </Button>
              </CheckoutButton>
            </SignedIn>
            <SignedOut>
              <SignInButton mode="modal">
                <Button variant="primary" className="w-full rounded-full">
                  Login to Subscribe
                </Button>
              </SignInButton>
            </SignedOut>
          </CardFooter>
        </Card>
      </div>

      <p className="mt-8 text-center text-sm text-ink-500">
        Checkout runs in test mode, so no real payment is taken.
      </p>
    </div>
  );
}
