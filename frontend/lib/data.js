import { Camera, BookOpen, ChefHat, Search } from "lucide-react";

// Every number here must match the real plan limits (lib/usage.js) and data
export const SITE_STATS = [
  { label: "Free Scans", val: "10/mo" },
  { label: "Free AI Recipes", val: "5/mo" },
  { label: "World Cuisines", val: "60+" },
  { label: "Cost to Start", val: "$0" },
];

export const FEATURES = [
  {
    title: "Scan Your Pantry",
    description:
      "Snap a photo of your fridge or pantry and AI lists the ingredients it sees.",
    icon: Camera,
    limit: "10 scans/mo free",
  },
  {
    title: "AI Chef Suggestions",
    description:
      "Get recipe ideas that use what you already have, so less food goes to waste.",
    icon: ChefHat,
    limit: "5 AI recipes/mo free",
  },
  {
    title: "Search Any Dish",
    description:
      "Type any dish for a step-by-step recipe, or browse by category and cuisine.",
    icon: Search,
    limit: "Unlimited browsing",
  },
  {
    title: "Digital Cookbook",
    description: "Save your favorite recipes and download any of them as a PDF.",
    icon: BookOpen,
    limit: "Unlimited saves",
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Scan",
    desc: "Point your camera at the fridge. AI identifies the ingredients.",
  },
  {
    step: "02",
    title: "Select",
    desc: "Pick one of the recipes suggested from what you have.",
  },
  {
    step: "03",
    title: "Savor",
    desc: "Follow simple steps. Eat delicious food.",
  },
];

// Helper function for category emojis
export function getCategoryEmoji(category) {
  const emojiMap = {
    Beef: "🥩",
    Chicken: "🍗",
    Dessert: "🍰",
    Lamb: "🍖",
    Miscellaneous: "🍴",
    Pasta: "🍝",
    Pork: "🥓",
    Seafood: "🦐",
    Side: "🥗",
    Starter: "🥟",
    Vegan: "🥬",
    Vegetarian: "🥕",
    Breakfast: "🍳",
    Goat: "🐐",
  };
  return emojiMap[category] || "🍽️";
}

// Helper function for country flags
export function getCountryFlag(country) {
  const emojiMap = {
    American: "🗽",
    British: "👑",
    Canadian: "🍁",
    Chinese: "🐉",
    Croatian: "⚽",
    Dutch: "🌷",
    Egyptian: "🐫",
    Filipino: "🌴",
    French: "🥐",
    Greek: "🏛️",
    Indian: "🪷",
    Irish: "☘️",
    Italian: "🍕",
    Jamaican: "🌴",
    Japanese: "🗾",
    Kenyan: "🦒",
    Malaysian: "🌺",
    Mexican: "🌮",
    Moroccan: "🕌",
    Polish: "🦅",
    Portuguese: "🚢",
    Russian: "❄️",
    Spanish: "💃",
    Thai: "🛕",
    Tunisian: "🏜️",
    Turkish: "🧿",
    Ukrainian: "🌻",
    Vietnamese: "🍜",
    Algerian: "🏜️",
    Argentinian: "⚽",
    Australian: "🦘",
    Norwegian: "❄️",
    "Saudi Arabian": "🕋",
    Slovakian: "🏔️",
    Syrian: "🏛️",
    Uruguayan: "⚽",
    Venezuelan: "🌞",
    // Cuisines TheMealDB added later
    Afghan: "🇦🇫",
    Albanian: "🇦🇱",
    Andorran: "🇦🇩",
    Angolan: "🇦🇴",
    "Antiguan, Barbudan": "🇦🇬",
    Argentine: "⚽",
    Armenian: "🇦🇲",
    Aruban: "🇦🇼",
    Austrian: "🇦🇹",
    Azerbaijani: "🇦🇿",
    Bahamian: "🇧🇸",
    Bangladeshi: "🇧🇩",
    Barbadian: "🇧🇧",
    Belgian: "🧇",
    Motswana: "🇧🇼",
    Brazilian: "🇧🇷",
    Bulgarian: "🇧🇬",
    Cambodian: "🇰🇭",
    Caymanian: "🇰🇾",
    Chilean: "🇨🇱",
    Colombian: "🇨🇴",
    "Costa Rican": "🇨🇷",
    Cuban: "🇨🇺",
    Danish: "🇩🇰",
    Dominican: "🇩🇲",
    Estonian: "🇪🇪",
    Laotian: "🇱🇦",
    Slovak: "🏔️",
  };

  return emojiMap[country] ?? "🌍";
}

// URL slug for a cuisine: "Saudi Arabian" -> "saudi-arabian",
// "Antiguan, Barbudan" -> "antiguan-barbudan"
export function cuisineSlug(area) {
  return String(area)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
