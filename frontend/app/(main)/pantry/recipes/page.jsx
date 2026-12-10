"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChefHat,
  Loader2,
  Sparkles,
  AlertCircle,
  TrendingUp,
  Package,
  Hourglass,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import useFetch from "@/hooks/use-fetch";
import { getRecipesByPantryIngredients } from "@/actions/recipe.actions";
import RecipeCard from "@/components/RecipeCard";
import AiWaitHint from "@/components/AiWaitHint";
import PricingModal from "@/components/PricingModal";
import AddToPantryModal from "@/components/AddToPantryModal";
import { daysLeftLabel, localDateString } from "@/lib/expiry";

export default function PantryRecipesPage() {
  const {
    loading,
    data: recipesData,
    fn: fetchSuggestions,
  } = useFetch(getRecipesByPantryIngredients);
  const [isScanOpen, setIsScanOpen] = useState(false);

  // The user's local day, so "expiring soon" matches their calendar
  const loadSuggestions = () => fetchSuggestions({ today: localDateString() });

  // Load suggestions on mount
  useEffect(() => {
    fetchSuggestions({ today: localDateString() });
  }, [fetchSuggestions]);

  const recipes = recipesData?.recipes || [];
  const ingredientsUsed = recipesData?.ingredientsUsed || "";
  const expiringSoon = recipesData?.expiringSoon || [];
  const skippedExpired = recipesData?.skippedExpired || [];

  // `loading` is null before the first request starts, so treat that as loading too
  const isLoading = loading !== false;
  const emptyPantry = !isLoading && recipesData?.emptyPantry;
  const limitReached = !isLoading && recipesData?.limitReached;
  const failed =
    !isLoading &&
    recipesData?.success === false &&
    !recipesData.emptyPantry &&
    !recipesData.limitReached;

  return (
    <div className="min-h-screen bg-ink-50 pt-24 pb-16 px-4">
      <div className="container mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/pantry"
            className="inline-flex items-center gap-2 text-ink-600 hover:text-brand-700 transition-colors mb-4 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Pantry
          </Link>

          <div className="flex items-center gap-3 mb-6">
            <ChefHat className="w-16 h-16 text-brand-600" />
            <div>
              <h1 className="text-4xl md:text-5xl font-bold text-ink-900 tracking-tight">
                What Can I Cook?
              </h1>
              <p className="text-ink-600 font-light">
                AI-powered recipe suggestions based on your pantry
              </p>
            </div>
          </div>

          {/* Food to use up first */}
          {!isLoading && expiringSoon.length > 0 && (
            <div className="animate-rise bg-saffron-400/10 p-4 rounded-3xl border border-saffron-400/70 mb-4">
              <div className="flex items-start gap-3">
                <Hourglass className="w-5 h-5 text-ink-900 mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-bold text-ink-900 mb-2">
                    Using up first
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {expiringSoon.map((item) => (
                      <li
                        key={item.name}
                        className="inline-flex items-center gap-2 rounded-full border border-saffron-400/70 bg-surface px-3 py-0.5 text-sm text-ink-900"
                      >
                        <span className="font-semibold">{item.name}</span>
                        <span className="text-ink-500">
                          {daysLeftLabel(item.daysLeft)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Ingredients Used */}
          {ingredientsUsed && (
            <div className="bg-surface p-4 rounded-3xl border border-ink-200 mb-4">
              <div className="flex items-start gap-3">
                <Package className="w-5 h-5 text-brand-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-bold text-ink-900 mb-1">
                    Your Available Ingredients:
                  </h3>
                  <p className="text-ink-600 text-sm font-light">
                    {ingredientsUsed}
                  </p>
                  {skippedExpired.length > 0 && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-red-600">
                      <TriangleAlert className="w-3.5 h-3.5 mt-px shrink-0" />
                      Left out, past its use-by date: {skippedExpired.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Usage Stats */}
          {recipesData?.success && (
            <div className="bg-brand-50 p-4 rounded-2xl border border-brand-200 inline-flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-brand-600" />
              <div className="text-sm">
                {recipesData.recommendationsLimit === "unlimited" ? (
                  <>
                    <span className="font-bold text-brand-600">∞</span>
                    <span className="text-brand-700 font-light">
                      {" "}
                      Unlimited AI recommendations (Pro Plan)
                    </span>
                  </>
                ) : (
                  <span className="text-brand-700 font-light">
                    Upgrade to Pro for unlimited AI recommendations
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-12 h-12 text-brand-600 animate-spin mb-6" />
            <h2 className="text-2xl font-bold text-ink-900 mb-2">
              Finding Perfect Recipes...
            </h2>
            <p className="text-ink-600 font-light">
              Our AI chef is analyzing your ingredients
            </p>
            <AiWaitHint className="mt-4 text-ink-500" />
          </div>
        )}

        {/* Recipes Grid - Using RecipeCard Component */}
        {!isLoading && recipes.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-brand-600" />
                <h2 className="text-2xl font-bold text-ink-900">
                  Recipe Suggestions
                </h2>
              </div>
              <Badge
                variant="outline"
                className="border border-ink-300 text-ink-700 font-semibold"
              >
                {recipes.length} {recipes.length === 1 ? "recipe" : "recipes"}
              </Badge>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {recipes.map((recipe, index) => (
                <RecipeCard key={index} recipe={recipe} variant="pantry" />
              ))}
            </div>

            {/* Refresh Button */}
            <div className="mt-8 text-center">
              <Button
                onClick={loadSuggestions}
                variant="outline"
                className="rounded-full border-2 border-ink-300 bg-transparent hover:border-ink-900 hover:bg-ink-900 hover:text-ink-50 gap-2"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Get New Suggestions
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Empty Pantry State */}
        {emptyPantry && (
          <div className="bg-surface p-12 text-center rounded-3xl border-2 border-dashed border-ink-300">
            <div className="bg-brand-50 w-20 h-20 rounded-full border-2 border-brand-200 flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-10 h-10 text-brand-600" />
            </div>
            <h3 className="text-2xl font-bold text-ink-900 mb-2">
              {recipesData.allExpired
                ? "Everything Is Past Its Date"
                : "Your Pantry is Empty"}
            </h3>
            <p className="text-ink-600 mb-8 max-w-md mx-auto font-light">
              {recipesData.allExpired
                ? "All your pantry items are past their use-by date. Check them and update the dates, or add some fresh ingredients."
                : "Add ingredients to your pantry first so we can suggest delicious recipes you can make!"}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={() => setIsScanOpen(true)}
                className="bg-primary hover:bg-primary-hover text-white gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Scan with AI
              </Button>
              <Link href="/pantry">
                <Button
                  variant="outline"
                  className="rounded-full border-2 border-ink-300 bg-transparent hover:border-ink-900 hover:bg-ink-900 hover:text-ink-50 gap-2"
                >
                  Add Manually
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Something went wrong (e.g. the AI is busy) */}
        {failed && (
          <div className="bg-surface p-12 text-center rounded-3xl border-2 border-dashed border-ink-300">
            <div className="bg-red-50 w-20 h-20 rounded-full border-2 border-red-200 flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-10 h-10 text-red-600" />
            </div>
            <h3 className="text-2xl font-bold text-ink-900 mb-2">
              Couldn&apos;t get suggestions
            </h3>
            <p className="text-ink-600 mb-8 max-w-md mx-auto font-light">
              {recipesData.error}
            </p>
            <Button
              onClick={loadSuggestions}
              className="bg-primary hover:bg-primary-hover text-white gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Try Again
            </Button>
          </div>
        )}

        {/* Rate Limit Reached */}
        {limitReached && (
          <div className="bg-brand-50 p-12 text-center rounded-3xl border border-brand-200">
            <div className="bg-brand-100 w-20 h-20 rounded-full border-2 border-brand-200 flex items-center justify-center mx-auto mb-6">
              <Sparkles className="w-10 h-10 text-brand-600" />
            </div>
            <h3 className="text-2xl font-bold text-ink-900 mb-2">
              {recipesData.isPro ? "Daily Limit Reached" : "Monthly Limit Reached"}
            </h3>
            <p className="text-ink-600 mb-8 max-w-md mx-auto font-light">
              {recipesData.error}
            </p>
            {!recipesData.isPro && (
              <PricingModal>
                <Button className="bg-primary hover:bg-primary-hover text-white gap-2">
                  <Sparkles className="w-4 h-4" />
                  Upgrade to Pro
                </Button>
              </PricingModal>
            )}
          </div>
        )}
      </div>
      <AddToPantryModal
        isOpen={isScanOpen}
        onClose={() => setIsScanOpen(false)}
        onSuccess={loadSuggestions}
      />
    </div>
  );
}
