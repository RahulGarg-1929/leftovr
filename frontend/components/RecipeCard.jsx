import Link from "next/link";
import Image from "next/image";
import { Clock, Users, ChefHat, Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import OnboardingTip from "@/components/OnboardingTip";

// Great matches get the brand green, good ones saffron, the rest neutral
function matchBadgeClass(percentage) {
  if (percentage >= 90) return "bg-primary text-primary-foreground";
  if (percentage >= 75) return "bg-saffron-400 text-forest-950";
  return "bg-ink-700 text-ink-50";
}

export default function RecipeCard({ recipe, variant = "default", showUsesUpTip = false }) {
  // Handle different recipe data structures
  const getRecipeData = () => {
    // For MealDB recipes (category/cuisine pages)
    if (recipe.strMeal) {
      return {
        title: recipe.strMeal,
        image: recipe.strMealThumb,
        href: `/recipe?cook=${encodeURIComponent(recipe.strMeal)}`,
        showImage: true,
      };
    }

    // For AI-generated pantry recipes
    if (recipe.matchPercentage) {
      return {
        title: recipe.title,
        description: recipe.description,
        category: recipe.category,
        cuisine: recipe.cuisine,
        prepTime: recipe.prepTime,
        cookTime: recipe.cookTime,
        servings: recipe.servings,
        matchPercentage: recipe.matchPercentage,
        missingIngredients: recipe.missingIngredients || [],
        usesExpiring: recipe.usesExpiring || [],
        image: recipe.imageUrl, // Add image support
        href: `/recipe?cook=${encodeURIComponent(recipe.title)}`,
        showImage: !!recipe.imageUrl, // Show if image exists
      };
    }

    // Recipes from our database (saved recipes, search results)
    if (recipe) {
      return {
        title: recipe.title,
        description: recipe.description,
        category: recipe.category,
        cuisine: recipe.cuisine,
        prepTime: recipe.prepTime,
        cookTime: recipe.cookTime,
        servings: recipe.servings,
        image: recipe.imageUrl,
        href: `/recipe?cook=${encodeURIComponent(recipe.title)}`,
        showImage: !!recipe.imageUrl,
      };
    }

    return {};
  };

  const data = getRecipeData();

  // Variant: grid (for category/cuisine pages with images)
  if (variant === "grid") {
    return (
      <Link href={data.href}>
        <Card className="rounded-2xl overflow-hidden border-ink-200 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-900/10 hover:-translate-y-1 transition-all duration-300 cursor-pointer group pt-0">
          {/* Image */}
          {data.showImage ? (
            <div className="relative aspect-square">
              <Image
                src={data.image}
                alt={data.title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-white text-sm font-medium">
                    Click to view recipe
                  </p>
                </div>
              </div>
            </div>
          ) : (
            // Fallback gradient background when no image
            <div className="relative aspect-square bg-gradient-to-br from-forest-600 via-forest-500 to-saffron-400 flex items-center justify-center">
              <ChefHat className="w-20 h-20 text-white/30" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
            </div>
          )}

          {/* Title */}
          <CardHeader>
            <CardTitle className="text-lg font-bold text-ink-900 group-hover:text-brand-700 transition-colors line-clamp-2">
              {data.title}
            </CardTitle>
          </CardHeader>
        </Card>
      </Link>
    );
  }

  // Variant: pantry (for AI-generated suggestions with match percentage)
  if (variant === "pantry") {
    return (
      <Card
        className={`rounded-2xl hover:shadow-xl hover:shadow-brand-900/10 hover:-translate-y-1 transition-all duration-300 overflow-hidden ${
          data.usesExpiring?.length
            ? "border-saffron-400 ring-1 ring-saffron-400/50"
            : "border-ink-200"
        }`}
      >
        {/* Image at top (if available) */}
        {data.showImage && (
          <div className="relative aspect-video">
            <Image
              src={data.image}
              alt={data.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
            {/* Match Percentage Badge on Image */}
            {data.matchPercentage && (
              <div className="absolute top-4 right-4">
                <Badge
                  className={`${matchBadgeClass(
                    data.matchPercentage
                  )} text-lg px-3 py-1.5 shadow-lg`}
                >
                  {data.matchPercentage}% Match
                </Badge>
              </div>
            )}
          </div>
        )}

        <CardHeader>
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="flex flex-wrap gap-2 mb-3">
                {data.cuisine && (
                  <Badge
                    variant="outline"
                    className="text-brand-600 border-brand-200 capitalize"
                  >
                    {data.cuisine}
                  </Badge>
                )}
                {data.category && (
                  <Badge
                    variant="outline"
                    className="text-ink-600 border-ink-200 capitalize"
                  >
                    {data.category}
                  </Badge>
                )}
              </div>
            </div>
            {/* Match Percentage Badge (if no image) */}
            {!data.showImage && data.matchPercentage && (
              <div className="flex flex-col items-end gap-1">
                <Badge
                  className={`${matchBadgeClass(
                    data.matchPercentage
                  )} text-lg px-3 py-1`}
                >
                  {data.matchPercentage}%
                </Badge>
                <span className="text-xs text-ink-500">Match</span>
              </div>
            )}
          </div>

          <CardTitle className="text-2xl font-bold text-ink-900">
            {data.title}
          </CardTitle>

          {data.description && (
            <CardDescription className="text-ink-600 leading-relaxed mt-2">
              {data.description}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-4 flex-1">
          {/* Expiring food this recipe uses up */}
          {data.usesExpiring?.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {showUsesUpTip ? (
                <OnboardingTip
                  id="uses-up"
                  title="Uses up"
                  text="This recipe cooks food from your pantry that's about to go off, so it's shown first. Less waste, same dinner."
                >
                  <UsesUpPill />
                </OnboardingTip>
              ) : (
                <UsesUpPill />
              )}
              <span className="text-ink-700">
                {data.usesExpiring.join(", ")}
              </span>
            </div>
          )}

          {/* Time & Servings */}
          {(data.prepTime || data.cookTime || data.servings) && (
            <div className="flex gap-4 text-sm text-ink-500">
              {(data.prepTime || data.cookTime) && (
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>
                    {parseInt(data.prepTime || 0) +
                      parseInt(data.cookTime || 0)}{" "}
                    mins
                  </span>
                </div>
              )}
              {data.servings && (
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  <span>{data.servings} servings</span>
                </div>
              )}
            </div>
          )}

          {/* Missing Ingredients */}
          {data.missingIngredients && data.missingIngredients.length > 0 && (
            <div className="p-4 rounded-xl bg-brand-50 border border-brand-100">
              <h4 className="text-sm font-semibold text-brand-900 mb-2">
                You&apos;ll need:
              </h4>
              <div className="flex flex-wrap gap-2">
                {data.missingIngredients.map((ingredient, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="text-brand-700 border-brand-200 bg-surface"
                  >
                    {ingredient}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter>
          <Link href={data.href} className="w-full">
            <Button className="w-full bg-primary hover:bg-primary-hover text-white gap-2">
              <ChefHat className="w-4 h-4" />
              View Full Recipe
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  // Variant: list (for saved recipes, search results)
  if (variant === "list") {
    return (
      <Link href={data.href}>
        <Card className="rounded-2xl border-ink-200 hover:shadow-lg hover:border-brand-300 transition-all cursor-pointer group overflow-hidden py-0">
          <div className="flex flex-col md:flex-row">
            {/* Image (if available) */}
            {data.showImage ? (
              <div className="relative w-full md:w-48 aspect-video md:aspect-square flex-shrink-0">
                <Image
                  src={data.image}
                  alt={data.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 768px) 100vw, 192px"
                />
              </div>
            ) : (
              // Fallback gradient when no image
              <div className="relative w-full md:w-48 aspect-video md:aspect-square flex-shrink-0 bg-gradient-to-br from-forest-600 to-saffron-400 flex items-center justify-center">
                <ChefHat className="w-12 h-12 text-white/30" />
              </div>
            )}

            {/* Content */}
            <div className="flex-1 py-5">
              <CardHeader>
                <div className="flex flex-wrap gap-2 mb-2">
                  {data.cuisine && (
                    <Badge
                      variant="outline"
                      className="text-brand-600 border-brand-200 capitalize"
                    >
                      {data.cuisine}
                    </Badge>
                  )}
                  {data.category && (
                    <Badge
                      variant="outline"
                      className="text-ink-600 border-ink-200 capitalize"
                    >
                      {data.category}
                    </Badge>
                  )}
                </div>

                <CardTitle className="text-xl font-bold text-ink-900 group-hover:text-brand-700 transition-colors">
                  {data.title}
                </CardTitle>

                {data.description && (
                  <CardDescription className="line-clamp-2">
                    {data.description}
                  </CardDescription>
                )}
              </CardHeader>

              {(data.prepTime || data.cookTime || data.servings) && (
                <CardContent>
                  <div className="flex gap-4 text-sm text-ink-500 pt-4">
                    {(data.prepTime || data.cookTime) && (
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>
                          {parseInt(data.prepTime || 0) +
                            parseInt(data.cookTime || 0)}{" "}
                          mins
                        </span>
                      </div>
                    )}
                    {data.servings && (
                      <div className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        <span>{data.servings} servings</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              )}
            </div>
          </div>
        </Card>
      </Link>
    );
  }

  // Default variant (fallback)
  return (
    <Link href={data.href}>
      <Card className="rounded-2xl border-ink-200 hover:shadow-lg transition-all cursor-pointer overflow-hidden py-0">
        {data.showImage && (
          <div className="relative aspect-video">
            <Image
              src={data.image}
              alt={data.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 400px"
            />
          </div>
        )}
        <CardHeader>
          <CardTitle className="text-lg">{data.title}</CardTitle>
          {data.description && (
            <CardDescription className="line-clamp-2">
              {data.description}
            </CardDescription>
          )}
        </CardHeader>
      </Card>
    </Link>
  );
}

function UsesUpPill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron-400 text-forest-950 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide">
      <Hourglass className="w-3 h-3" aria-hidden="true" />
      Uses up
    </span>
  );
}
