"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "@goddonebianu/design-system/theme-provider";
import { cn } from "@goddonebianu/design-system/cn";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";

export function AppearanceSection() {
  const t = useTranslations("settings");
  const { currentTheme, setTheme, availableThemes } = useTheme();

  const themeNames: Record<string, string> = {
    teal: t("themeNames.teal"),
    blue: t("themeNames.blue"),
    violet: t("themeNames.violet"),
    rose: t("themeNames.rose"),
    amber: t("themeNames.amber"),
    emerald: t("themeNames.emerald"),
    orange: t("themeNames.orange"),
    slate: t("themeNames.slate"),
    sage: t("themeNames.sage"),
    taupe: t("themeNames.taupe"),
    mauve: t("themeNames.mauve"),
    mist: t("themeNames.mist"),
    dusty: t("themeNames.dusty"),
    olive: t("themeNames.olive"),
  };

  return (
    <Card variant="flat" padding="md">
      <h2 className="mb-3 text-sm font-semibold text-gray-700">{t("themeColor")}</h2>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
        {availableThemes.map((theme) => (
          <Button
            key={theme.id}
            variant="secondary"
            onClick={() => setTheme(theme.id)}
            className={cn(
              "group relative flex h-auto flex-col items-center gap-2 rounded-lg p-2 transition-all",
              currentTheme === theme.id ? "ring-2 ring-offset-2" : "hover:bg-gray-50"
            )}
            style={{
              ["--tw-ring-color" as string]: theme.colors[500],
            }}
          >
            <div
              className="h-8 w-8 rounded-full shadow-md ring-1 ring-black/10"
              style={{ backgroundColor: theme.colors[500] }}
            />
            <span className="text-xs text-gray-600 group-hover:text-gray-900">
              {themeNames[theme.id] ?? theme.id}
            </span>
          </Button>
        ))}
      </div>
    </Card>
  );
}
