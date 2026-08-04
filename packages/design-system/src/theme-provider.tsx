"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  THEME_PRESETS,
  DEFAULT_THEME,
  getThemePreset,
  type ThemePreset,
} from "./theme-presets";

type ThemeContextType = {
  currentTheme: string;
  themePreset: ThemePreset;
  setTheme: (themeId: string) => void;
  availableThemes: ThemePreset[];
};

const ThemeContext = createContext<ThemeContextType | null>(null);

const STORAGE_KEY = "theme-preset";

function getInitialTheme(): string {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved && getThemePreset(saved) ? saved : DEFAULT_THEME;
}

// After tokens.css moved to `@theme inline` (T1), utilities reference source
// variables directly: bg-primary-500 → var(--primary-500), bg-primary →
// var(--primary), ring-ring → var(--ring), bg-primary-foreground →
// var(--primary-foreground). The `--color-*` namespace no longer exists on
// :root, so writing `--color-primary-${shade}` would be dead code. Write the
// shade source variables (50-950) plus the semantic --primary/--ring (500
// shade) so every primary utility follows the selected preset.
//
// --primary-foreground is deliberately NOT the preset's 50 tint: the 50
// shade on a 500 background fails WCAG AA 4.5:1 in 11/14 presets (<3:1 in
// 6/14, incl. default mist 2.91:1). Pure white is the design-system source
// default (tokens.css `--primary-foreground: #ffffff`) and beats the tint on
// contrast in all 14 presets — it also restores the pre-plan navbar
// (text-primary-foreground on bg-primary-500 was `text-white`). The tint
// write was a plan-spec error caught by the code-quality gate.
function applyThemeColors(preset: ThemePreset): void {
  const root = document.documentElement;
  Object.entries(preset.colors).forEach(([shade, color]) => {
    root.style.setProperty(`--primary-${shade}`, color);
  });
  root.style.setProperty("--primary", preset.colors["500"]);
  root.style.setProperty("--ring", preset.colors["500"]);
  // Fixed white for contrast (see comment above); do not swap back to the
  // preset tint without a contrast guard across all 14 presets.
  root.style.setProperty("--primary-foreground", "#ffffff");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>(DEFAULT_THEME);
  const [hydrated, setHydrated] = useState(false);

  // Mount-only hydration from localStorage. Do NOT add currentTheme to deps —
  // it would read a stale localStorage value (persist effect runs after this
  // one) and revert the user's color pick, causing an infinite flicker.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentTheme(getInitialTheme());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const preset = getThemePreset(currentTheme);
    if (preset) {
      applyThemeColors(preset);
      localStorage.setItem(STORAGE_KEY, currentTheme);
    }
  }, [currentTheme, hydrated]);

  const setTheme = (themeId: string) => {
    if (getThemePreset(themeId)) {
      setCurrentTheme(themeId);
    }
  };

  const themePreset = getThemePreset(currentTheme) || THEME_PRESETS[0];

  const value = {
    currentTheme,
    themePreset,
    setTheme,
    availableThemes: THEME_PRESETS,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
