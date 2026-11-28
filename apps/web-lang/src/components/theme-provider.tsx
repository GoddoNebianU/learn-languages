/**
 * Theme provider 兼容层。
 *
 * 为什么不直接用 `@goddonebianu/design-system/theme-provider`：
 * 该包源码在本 app 的 tsconfig（继承 `packages/config/tsconfig.base.json`，
 * 开启 `noUncheckedIndexedAccess`）下有一个 `THEME_PRESETS[0]` 可能为
 * `undefined` 的类型错误，`tsc --noEmit` 会检查被 import 的 `.tsx` 源码而失败。
 * 本 app 内实现同一套 provider 行为；主题预设数据从设计系统的唯一真源
 * `themes.json` 读取，localStorage key 为 `theme-preset-v2`。
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import presetData from "../../../../packages/design-system/src/themes.json";

export interface ThemePreset {
  id: string;
  name: string;
  colors: {
    50: string;
    100: string;
    200: string;
    300: string;
    400: string;
    500: string;
    600: string;
    700: string;
    800: string;
    900: string;
    950: string;
  };
}

interface ThemeContextType {
  currentTheme: string;
  themePreset: ThemePreset;
  setTheme: (themeId: string) => void;
  availableThemes: ThemePreset[];
}

const THEME_PRESETS: ThemePreset[] = presetData;
const DEFAULT_THEME = "teal";
const STORAGE_KEY = "theme-preset-v2";

const FALLBACK_PRESET: ThemePreset = THEME_PRESETS.find(
  (preset) => preset.id === DEFAULT_THEME
) ?? {
  id: DEFAULT_THEME,
  name: DEFAULT_THEME,
  colors: {
    50: "var(--primary-50)",
    100: "var(--primary-100)",
    200: "var(--primary-200)",
    300: "var(--primary-300)",
    400: "var(--primary-400)",
    500: "var(--primary-500)",
    600: "var(--primary-600)",
    700: "var(--primary-700)",
    800: "var(--primary-800)",
    900: "var(--primary-900)",
    950: "var(--primary-950)",
  },
};

const ThemeContext = createContext<ThemeContextType | null>(null);

function getThemePreset(themeId: string): ThemePreset | undefined {
  return THEME_PRESETS.find((preset) => preset.id === themeId);
}

function getInitialTheme(): string {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved && getThemePreset(saved) ? saved : DEFAULT_THEME;
}

/**
 * token 映射与设计系统一致：切换主题 = 重写 50-950 色阶 + 语义化
 * `--primary` / `--ring`；`--primary-foreground` 固定纯白。
 */
function applyThemeColors(preset: ThemePreset): void {
  const root = document.documentElement;
  Object.entries(preset.colors).forEach(([shade, color]) => {
    root.style.setProperty(`--primary-${shade}`, color);
  });
  root.style.setProperty("--primary", preset.colors["500"]);
  root.style.setProperty("--ring", preset.colors["500"]);
  root.style.setProperty("--primary-foreground", "#ffffff");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>(DEFAULT_THEME);
  const [hydrated, setHydrated] = useState(false);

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
    if (getThemePreset(themeId)) setCurrentTheme(themeId);
  };

  const themePreset = getThemePreset(currentTheme) ?? FALLBACK_PRESET;

  return (
    <ThemeContext.Provider
      value={{
        currentTheme,
        themePreset,
        setTheme,
        availableThemes: THEME_PRESETS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}
