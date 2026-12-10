// Builds the installable-app (PWA) icons in public/icons/ from the Sprout Bowl
// mark. Run with `node scripts/generate-pwa-icons.mjs` after changing the logo.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const OUT = new URL("../public/icons/", import.meta.url);

const GREEN = "#05773b";
const CREAM = "#fafaf6";
const MARK = `
  <path d="M11 33H53A21 21 0 0 1 11 33Z" fill="${CREAM}"/>
  <path d="M32.5 31C32.5 21 38.5 13.5 50 11.5C50 23 44 30 32.5 31Z" fill="#f4b93c"/>
  <path d="M31 31C27.5 24 21.5 20.5 14 20.5C15 28 21 31 31 31Z" fill="#9fe0b3"/>`;

// "any" icon: rounded tile, same as the favicon
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="15" fill="${GREEN}"/>${MARK}</svg>`;

// "maskable" icon: full-bleed square, mark shrunk into the 80% safe zone so
// Android's circle/squircle masks never clip the sprout
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${GREEN}"/>
  <g transform="translate(32 33) scale(0.78) translate(-32 -33)">${MARK}</g></svg>`;

await mkdir(OUT, { recursive: true });

const render = (svg, size, file) =>
  sharp(Buffer.from(svg), { density: 600 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(new URL(file, OUT).pathname);

await Promise.all([
  render(rounded, 192, "icon-192.png"),
  render(rounded, 512, "icon-512.png"),
  render(maskable, 192, "maskable-192.png"),
  render(maskable, 512, "maskable-512.png"),
]);

console.log("PWA icons written to public/icons/");
