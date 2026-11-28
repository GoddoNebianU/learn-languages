"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  THEME_PRESETS,
  DEFAULT_THEME,
  getThemePreset,
  type ThemePreset,
} from "./theme-presets";

// Module-level invariant: the default preset must exist in themes.json.
// Throwing here fails fast at import time instead of rendering with an
// undefined preset, and gives the provider a non-optional fallback.
const FALLBACK_PRESET: ThemePreset = (() => {
  const preset = THEME_PRESETS.find(
    (candidate) => candidate.id === DEFAULT_THEME,
  );
  if (!preset) throw new Error("default theme preset missing");
  return preset;
})();

type ThemeContextType = {
  currentTheme: string;
  themePreset: ThemePreset;
  setTheme: (themeId: string) => void;
  availableThemes: ThemePreset[];
};

const ThemeContext = createContext<ThemeContextType | null>(null);

// 键名带版本：更换默认主题时 bump 一次，使存量 localStorage 选择失效，
// 全体访客落到新默认。
const STORAGE_KEY = "theme-preset-v2";

function getInitialTheme(): string {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved && getThemePreset(saved) ? saved : DEFAULT_THEME;
}

// tokens.css 的 utility 经 `@theme inline` 直接引用源变量：
// bg-primary-500 → var(--primary-500)、bg-primary → var(--primary)、
// ring-ring → var(--ring)。切换主题 = 重写各色阶源变量（50-950）
// 以及语义化的 --primary/--ring（500 色阶）。
//
// --primary-foreground 固定为纯白：500 色阶浅档在多数预设上无法满足
// WCAG AA 4.5:1（mist 仅 2.91:1），纯白在全部 14 个预设中对比度均更优。
function applyThemeColors(preset: ThemePreset): void {
  const root = document.documentElement;
  Object.entries(preset.colors).forEach(([shade, color]) => {
    root.style.setProperty(`--primary-${shade}`, color);
  });
  root.style.setProperty("--primary", preset.colors["500"]);
  root.style.setProperty("--ring", preset.colors["500"]);
  // --primary-foreground 固定纯白，理由见文件头注释。
  root.style.setProperty("--primary-foreground", "#ffffff");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>(DEFAULT_THEME);
  const [hydrated, setHydrated] = useState(false);

  // 仅在挂载时从 localStorage 进行水合。不要将 currentTheme 加入依赖——
  // 它会读取到过期的 localStorage 值（持久化 effect 在本 effect 之后运行），
  // 从而回退用户选择的颜色，导致无限闪烁。
  useEffect(() => {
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

  const themePreset = getThemePreset(currentTheme) ?? FALLBACK_PRESET;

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
