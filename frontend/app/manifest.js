// Web app manifest (served at /manifest.webmanifest). It's what lets people
// install Leftovr to their home screen or desktop like a native app.
export default function manifest() {
  return {
    id: "/",
    name: "Leftovr - Turn your leftovers into meals",
    short_name: "Leftovr",
    description:
      "Snap a photo of your fridge and get recipe ideas from what you already have.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf6",
    theme_color: "#05773b",
    categories: ["food", "lifestyle", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon for these
    shortcuts: [
      {
        name: "My Pantry",
        short_name: "Pantry",
        url: "/pantry",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "My Recipes",
        short_name: "Recipes",
        url: "/recipes",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    // Shown in the richer install dialog on Android and desktop Chrome
    screenshots: [
      {
        src: "/screenshots/landing-wide.webp",
        sizes: "1600x1000",
        type: "image/webp",
        form_factor: "wide",
        label: "Leftovr home page",
      },
      {
        src: "/screenshots/recipe-wide.webp",
        sizes: "1600x1000",
        type: "image/webp",
        form_factor: "wide",
        label: "An AI recipe made from pantry items",
      },
      {
        src: "/screenshots/landing-narrow.webp",
        sizes: "780x1328",
        type: "image/webp",
        form_factor: "narrow",
        label: "Leftovr on a phone",
      },
    ],
  };
}
