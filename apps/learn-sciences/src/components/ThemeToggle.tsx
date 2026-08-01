"use client";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useThemeStore } from "../store/useThemeStore";

export function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggle);
  const t = useTranslations("common");
  const isDark = theme === "dark";

  return (
    <IconButton
      shape="round"
      tone="muted"
      onClick={toggle}
      title={isDark ? t("themeToLightTitle") : t("themeToDarkTitle")}
      aria-label={isDark ? t("themeToLight") : t("themeToDark")}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  );
}
