"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { THEME_COLORS } from "@/lib/theme-colors";

// The <meta name="theme-color"> tags follow the device setting by default, so
// when someone picks a theme by hand we point them all at that theme instead.
export function applyThemeColor(theme) {
  const color = THEME_COLORS[theme];
  if (!color) return;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", color));
}

function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  React.useEffect(() => applyThemeColor(resolvedTheme), [resolvedTheme]);
  return null;
}

export function ThemeProvider({ children, ...props }) {
  return (
    <NextThemesProvider {...props}>
      <ThemeColorSync />
      {children}
    </NextThemesProvider>
  );
}
