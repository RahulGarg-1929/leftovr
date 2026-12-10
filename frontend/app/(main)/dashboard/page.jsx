import React from "react";
import { Globe, ArrowRight, Sun } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getRecipeOfTheDay,
  getCategories,
  getAreas,
} from "@/actions/mealdb.actions";
import { cuisineSlug, getCategoryEmoji, getCountryFlag } from "@/lib/data";
import UseItUpReminder from "@/components/UseItUpReminder";
import GettingStarted from "@/components/GettingStarted";
import { cookies } from "next/headers";
import { getOnboardingProgress } from "@/actions/onboarding.actions";
import {
  CHECKLIST_DONE_SEEN_COOKIE,
  CHECKLIST_HIDDEN_COOKIE,
  onboardingChecklist,
} from "@/lib/onboarding";

export default async function DashboardPage() {
  // Fetch data server-side
  const cookieStore = await cookies();
  const checklistHidden =
    cookieStore.has(CHECKLIST_HIDDEN_COOKIE) || cookieStore.has(CHECKLIST_DONE_SEEN_COOKIE);

  const [recipeData, categoriesData, areasData, progressData] = await Promise.all([
    getRecipeOfTheDay(),
    getCategories(),
    getAreas(),
    checklistHidden ? null : getOnboardingProgress(),
  ]);

  // New users get a "Get started" checklist until they finish or hide it
  const checklist = progressData?.success
    ? onboardingChecklist(progressData.progress)
    : null;

  const recipeOfTheDay = recipeData?.recipe;
  const categories = categoriesData?.categories || [];
  const areas = areasData?.areas || [];

  return (
    <div className="min-h-screen bg-ink-50 py-16 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-5">
          <h1 className="animate-rise text-5xl md:text-7xl font-extrabold text-ink-900 mb-4 tracking-tight leading-tight">
            Fresh ideas,{" "}
            <span className="highlight-swipe text-brand-700 px-1 -mx-1">
              zero waste
            </span>{" "}
            🌿
          </h1>
          <p className="animate-rise delay-1 text-xl text-ink-600 font-light max-w-2xl">
            Discover recipes from around the world. Cook, create, and savor.
          </p>
        </div>

        {checklist && <GettingStarted checklist={checklist} />}

        {/* Nudge when pantry food is about to go off */}
        <UseItUpReminder />

        {/* Recipe of the Day - Hero Section */}
        {recipeOfTheDay && (
          <section className="mb-24 relative">
            <div className="flex items-center gap-2 mb-6">
              <Sun className="w-6 h-6 text-saffron-500" />
              <h2 className="text-3xl font-bold text-ink-900">
                Recipe of the Day
              </h2>
            </div>

            <div className="absolute top-20 left-5 z-10 flex items-center gap-3 mb-6">
              <Badge className="bg-saffron-400 text-forest-950 border-none font-bold uppercase tracking-wide shadow-md px-3 py-1">
                <Sun className="mr-1 w-4 h-4" />
                Today&apos;s Special
              </Badge>
            </div>

            <Link
              href={`/recipe?cook=${encodeURIComponent(
                recipeOfTheDay.strMeal
              )}`}
            >
              <div className="relative bg-surface rounded-3xl border border-ink-200 overflow-hidden shadow-sm hover:border-brand-300 hover:shadow-2xl hover:shadow-brand-900/10 transition-all duration-500 group cursor-pointer">
                <div className="grid md:grid-cols-2 gap-0">
                  {/* Image */}
                  <div className="relative aspect-4/3 md:aspect-auto overflow-hidden">
                    <Image
                      src={recipeOfTheDay.strMealThumb}
                      alt={recipeOfTheDay.strMeal}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>

                  {/* Content */}
                  <div className="p-8 md:p-12 flex flex-col justify-center">
                    <div className="flex flex-wrap gap-2 mb-6">
                      <Badge
                        variant="outline"
                        className="border border-brand-300 text-brand-800 bg-brand-100 font-semibold"
                      >
                        {recipeOfTheDay.strCategory}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border border-ink-200 text-ink-700 bg-ink-100 font-semibold"
                      >
                        <Globe className="w-3 h-3 mr-1" />
                        {recipeOfTheDay.strArea}
                      </Badge>
                    </div>

                    <h3 className="text-4xl md:text-5xl font-bold text-ink-900 mb-4 group-hover:text-brand-700 transition-colors leading-tight">
                      {recipeOfTheDay.strMeal}
                    </h3>

                    <p className="text-ink-600 mb-6 line-clamp-3 font-light text-lg">
                      {recipeOfTheDay.strInstructions?.substring(0, 200)}...
                    </p>

                    {recipeOfTheDay.strTags && (
                      <div className="flex flex-wrap gap-2 mb-6">
                        {recipeOfTheDay.strTags
                          .split(",")
                          .slice(0, 3)
                          .map((tag, i) => (
                            <Badge
                              key={i}
                              variant="secondary"
                              className="bg-ink-100 text-ink-600 border border-ink-200 text-xs"
                            >
                              {tag.trim()}
                            </Badge>
                          ))}
                      </div>
                    )}

                    <Button className="w-fit rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-5">
                      Start Cooking{" "}
                      <ArrowRight className="w-5 h-5 ml-2 transition-transform group-hover:translate-x-1" />
                    </Button>
                  </div>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* Browse by Categories */}
        <section className="mb-24">
          <div className="mb-8">
            <h2 className="text-4xl md:text-5xl font-bold text-ink-900 mb-2">
              Browse by Category
            </h2>
            <p className="text-ink-600 text-lg font-light">
              Find recipes that match your mood
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {categories.map((category) => (
              <Link
                key={category.strCategory}
                href={`/recipes/category/${category.strCategory.toLowerCase()}`}
              >
                <div className="bg-surface p-6 rounded-2xl border border-ink-200 hover:border-brand-300 hover:bg-brand-50 hover:-translate-y-1 hover:shadow-lg transition-all duration-300 text-center group cursor-pointer">
                  <div className="text-4xl mb-3 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                    {getCategoryEmoji(category.strCategory)}
                  </div>
                  <h3 className="font-bold text-ink-900 group-hover:text-brand-700 transition-colors text-sm">
                    {category.strCategory}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Browse by Cuisine */}
        <section className="pb-12">
          <div className="mb-8">
            <h2 className="text-4xl md:text-5xl font-bold text-ink-900 mb-2">
              Explore World Cuisines
            </h2>
            <p className="text-ink-600 text-lg font-light">
              Travel the globe through food
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {areas.map((area) => (
              <Link
                key={area.strArea}
                href={`/recipes/cuisine/${cuisineSlug(area.strArea)}`}
              >
                <div className="bg-surface p-5 rounded-2xl border border-ink-200 hover:border-brand-300 hover:bg-brand-50 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 group cursor-pointer">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">
                      {getCountryFlag(area.strArea)}
                    </span>
                    <span className="font-bold text-ink-900 group-hover:text-brand-700 transition-colors text-sm">
                      {area.strArea}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
