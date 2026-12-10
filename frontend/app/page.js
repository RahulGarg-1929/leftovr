import React from "react";
import { ArrowRight, Sparkles, Clock, Users } from "lucide-react";
import Image from "next/image";
import { SignUpButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { auth } from "@clerk/nextjs/server";
import { SITE_STATS, FEATURES, HOW_IT_WORKS_STEPS } from "@/lib/data";
import PricingSection from "@/components/PricingSection";
import Link from "next/link";

export default async function LandingPage() {
  const { has } = await auth();
  const subscriptionTier = has({ plan: "pro" }) ? "pro" : "free";

  return (
    <div className="min-h-screen bg-ink-50 text-ink-900">
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-center gap-12 md:gap-20">
            {/* Text Content */}
            <div className="flex-1 text-center md:text-left">
              <Badge
                variant="outline"
                className="animate-rise border border-brand-300 text-brand-800 bg-brand-100 text-sm font-semibold mb-6 px-3 py-1"
              >
                <Sparkles className="mr-1" />
                AI cooking assistant
              </Badge>

              <h1 className="animate-rise delay-1 text-5xl sm:text-6xl md:text-8xl font-extrabold mb-6 leading-[0.92] tracking-tight">
                Turn your{" "}
                <span className="highlight-swipe text-brand-700 px-1 -mx-1">
                  leftovers
                </span>{" "}
                into <br />
                masterpieces.
              </h1>

              <p className="animate-rise delay-2 text-xl md:text-2xl text-ink-600 mb-10 max-w-lg mx-auto md:mx-0 font-light">
                Snap a photo of your fridge. We&apos;ll tell you what to cook.
                Save money, reduce waste, and eat better tonight.
              </p>

              <Link href="/dashboard" className="animate-rise delay-3 inline-block">
                <Button
                  size="xl"
                  variant="primary"
                  className="group px-8 py-6 text-lg rounded-full shadow-lg shadow-brand-600/20 hover:shadow-xl hover:shadow-brand-600/25 hover:-translate-y-0.5"
                >
                  Start Cooking Free{" "}
                  <ArrowRight className="ml-2 w-5 h-5 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>

              <p className="animate-rise delay-4 mt-6 text-sm text-ink-500">
                <span className="font-bold text-ink-900">Free to start.</span>{" "}
                No credit card needed.
              </p>
            </div>

            {/* Hero Image */}
            <Card className="animate-rise delay-2 relative w-full max-w-md aspect-4/5 rounded-[2rem] border-0 bg-ink-200 overflow-hidden py-0 shadow-2xl shadow-forest-900/20 ring-1 ring-ink-200 md:rotate-2 hover:rotate-0 transition-transform duration-700">
              <Image
                src="/hero-bowl.webp"
                alt="A bowl of rice, roasted sweet potato, beans and greens"
                width={500}
                height={625}
                priority
                className="w-full h-full object-cover"
              />

              {/* Floating Card */}
              <Card className="animate-float absolute bottom-6 left-6 right-6 bg-surface/95 backdrop-blur-sm rounded-2xl border border-ink-200 shadow-xl py-0">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start gap-3 mb-2">
                    <h3 className="font-bold text-lg leading-tight">
                      Leftover Veggie Rice Bowl
                    </h3>
                    <Badge className="bg-primary text-primary-foreground font-bold border-none shrink-0">
                      96% match
                    </Badge>
                  </div>
                  <div className="flex gap-4 text-xs text-ink-500 font-medium">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> 20 mins
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" /> 2 servings
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Card>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="py-12 bg-forest-900">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center px-4">
          {SITE_STATS.map((stat, i) => (
            <div key={i}>
              <div className="font-display text-4xl font-extrabold mb-1 text-white">
                {stat.val}
              </div>
              <Badge
                variant="secondary"
                className="bg-transparent text-saffron-300 text-sm uppercase tracking-wider font-medium border-none"
              >
                {stat.label}
              </Badge>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="mb-16">
            <h2 className="text-5xl md:text-6xl font-bold mb-4">
              Your Smart Kitchen
            </h2>
            <p className="text-ink-600 text-xl font-light">
              Everything you need to master your meal prep.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {FEATURES.map((feature, index) => {
              const IconComponent = feature.icon;
              return (
                <Card
                  key={index}
                  className="rounded-3xl border border-ink-200 bg-surface hover:border-brand-300 hover:shadow-xl hover:shadow-brand-900/5 hover:-translate-y-1 transition-all duration-300 group py-0"
                >
                  <CardContent className="p-8">
                    <div className="flex justify-between items-start mb-6">
                      <div className="rounded-2xl bg-brand-100 text-brand-700 p-3 group-hover:bg-primary group-hover:text-primary-foreground group-hover:-rotate-6 transition-all duration-300">
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <Badge
                        variant="secondary"
                        className="text-xs font-medium bg-ink-100 text-ink-600 border border-ink-200"
                      >
                        {feature.limit}
                      </Badge>
                    </div>
                    <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
                    <p className="text-ink-600 text-lg font-light">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 px-4 bg-forest-950 text-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-5xl md:text-6xl font-bold mb-16">
            Cook in 3 Steps
          </h2>

          <div className="space-y-12">
            {HOW_IT_WORKS_STEPS.map((item, i) => (
              <div key={i}>
                <div className="flex gap-6 items-start">
                  <Badge
                    variant="outline"
                    className="font-display text-6xl font-extrabold text-saffron-400 border-none bg-transparent p-0 h-auto"
                  >
                    {item.step}
                  </Badge>
                  <div>
                    <h3 className="text-2xl font-bold mb-3">{item.title}</h3>
                    <p className="text-lg text-white/70 font-light">
                      {item.desc}
                    </p>
                  </div>
                </div>
                {i < HOW_IT_WORKS_STEPS.length - 1 && (
                  <hr className="my-8 border-white/15" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing - Now Using Component */}
      <section className="py-24 px-4">
        <PricingSection subscriptionTier={subscriptionTier} />
      </section>
    </div>
  );
}
