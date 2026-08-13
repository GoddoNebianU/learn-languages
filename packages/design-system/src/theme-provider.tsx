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

// tokens.css 迁移到 `@theme inline`（T1）后，utility 直接引用源变量：
// bg-primary-500 → var(--primary-500)、bg-primary → var(--primary)、
// ring-ring → var(--ring)、bg-primary-foreground → var(--primary-foreground)。
// `--color-*` 命名空间在 :root 上已不存在，因此写入
// `--color-primary-${shade}` 会是死代码。这里写入各色阶源变量（50-950）
// 以及语义化的 --primary/--ring（500 色阶），使每个 primary utility 都跟随
// 选中的预设。
//
// --primary-foreground 有意不使用预设的 50 色调：在 500 背景上，50 色阶
// 在 14 个预设中有 11 个无法满足 WCAG AA 4.5:1（其中 6/14 低于 3:1，含默认
// mist 仅 2.91:1）。纯白是 design-system 的源默认值
// （tokens.css `--primary-foreground: #ffffff`），在全部 14 个预设中对比度
// 均优于该色调——同时也恢复了改版前的导航栏样式
// （bg-primary-500 上的 text-primary-foreground 原本就是 `text-white`）。写入
// 该色调是一个计划规格错误，已被代码质量门禁拦截。
function applyThemeColors(preset: ThemePreset): void {
  const root = document.documentElement;
  Object.entries(preset.colors).forEach(([shade, color]) => {
    root.style.setProperty(`--primary-${shade}`, color);
  });
  root.style.setProperty("--primary", preset.colors["500"]);
  root.style.setProperty("--ring", preset.colors["500"]);
  // 为对比度固定为白色（见上方注释）；未经全部 14 个预设的对比度校验前，
  // 不要改回预设色调。
  root.style.setProperty("--primary-foreground", "#ffffff");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>(DEFAULT_THEME);
  const [hydrated, setHydrated] = useState(false);

  // 仅在挂载时从 localStorage 进行水合。不要将 currentTheme 加入依赖——
  // 它会读取到过期的 localStorage 值（持久化 effect 在本 effect 之后运行），
  // 从而回退用户选择的颜色，导致无限闪烁。
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync theme from localStorage on mount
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
