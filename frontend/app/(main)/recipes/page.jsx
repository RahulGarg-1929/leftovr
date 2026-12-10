"use client";

import { useEffect } from "react";
import { Bookmark, Loader2, ChefHat } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import useFetch from "@/hooks/use-fetch";
import { getSavedRecipes } from "@/actions/recipe.actions";
import RecipeCard from "@/components/RecipeCard";

export default function SavedRecipesPage() {
  const {
    loading,
    data: recipesData,
    fn: fetchSavedRecipes,
  } = useFetch(getSavedRecipes);

  useEffect(() => {
    fetchSavedRecipes();
  }, [fetchSavedRecipes]);

  const recipes = recipesData?.recipes || [];

  return (
    <div className="min-h-screen bg-ink-50 pt-24 pb-16 px-4">
      <div className="container mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex items-center gap-1 mb-8">
          <Bookmark className="w-25 h-25 text-brand-600 " />
          <div>
            <h1 className="text-4xl md:text-6xl font-bold text-ink-900 tracking-tight leading-tight">
              My Saved Recipes
            </h1>
            <p className="text-ink-600">
              Your personal collection of favorite recipes
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-12 h-12 text-brand-600 animate-spin mb-6" />
            <p className="text-ink-600">Loading your saved recipes...</p>
          </div>
        )}

        {/* Recipes Grid */}
        {!loading && recipes.length > 0 && (
          <div className="grid md:grid-cols-2 gap-6">
            {recipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                variant="list"
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && recipesData?.success && recipes.length === 0 && (
          <div className="bg-surface rounded-3xl p-12 text-center border-2 border-dashed border-ink-300">
            <div className="bg-brand-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Bookmark className="w-10 h-10 text-brand-600" />
            </div>
            <h3 className="text-2xl font-bold text-ink-900 mb-2">
              Your cookbook is empty
            </h3>
            <p className="text-ink-600 mb-8 max-w-md mx-auto font-light">
              When a recipe looks good, tap <span className="font-semibold text-ink-900">Save</span>{" "}
              on its page and it lands here, ready for next time.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/pantry/recipes">
                <Button className="bg-primary hover:bg-primary-hover text-white gap-2">
                  <ChefHat className="w-4 h-4" />
                  Find recipes for my pantry
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" className="border-ink-300 gap-2">
                  Browse recipe ideas
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
