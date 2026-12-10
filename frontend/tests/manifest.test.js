import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import manifest from "@/app/manifest";

const publicFile = (src) => new URL(`../public${src}`, import.meta.url);

describe("web app manifest", () => {
  const m = manifest();

  it("has what browsers need to offer install", () => {
    expect(m.name).toBeTruthy();
    expect(m.short_name).toBe("Leftovr");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    const sizes = m.icons.filter((i) => i.purpose === "any").map((i) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512")).toBe(true);
  });

  it("points only at images that exist, at their stated size", async () => {
    const images = [
      ...m.icons,
      ...m.screenshots,
      ...m.shortcuts.flatMap((s) => s.icons),
    ];
    for (const { src, sizes } of images) {
      expect(existsSync(publicFile(src)), src).toBe(true);
      const { width, height } = await sharp(readFileSync(publicFile(src))).metadata();
      expect(`${width}x${height}`, src).toBe(sizes);
    }
  });

  it("has an offline page and service worker", () => {
    expect(existsSync(publicFile("/offline.html"))).toBe(true);
    const sw = readFileSync(publicFile("/sw.js"), "utf8");
    expect(sw).toContain('"/offline.html"');
  });
});
