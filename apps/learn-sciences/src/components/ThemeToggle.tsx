"use client";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useThemeStore } from "../store/useThemeStore";

export function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggle);
  const isDark = theme === "dark";

  return (
    <IconButton
      shape="round"
      tone="muted"
      onClick={toggle}
      title={isDark ? "切换到亮色" : "切换到暗色"}
      aria-label={isDark ? "切换到亮色主题" : "切换到暗色主题"}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  );
}
