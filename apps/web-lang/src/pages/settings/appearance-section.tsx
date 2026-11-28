import type { CSSProperties } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { useTheme } from "@goddonebianu/design-system/theme-provider";

export function AppearanceSection() {
  const { t } = useTranslation();
  const { currentTheme, setTheme, availableThemes } = useTheme();

  const themeNames: Record<string, string> = {
    teal: t("settings.themeNames.teal"),
    blue: t("settings.themeNames.blue"),
    violet: t("settings.themeNames.violet"),
    rose: t("settings.themeNames.rose"),
    amber: t("settings.themeNames.amber"),
    emerald: t("settings.themeNames.emerald"),
    orange: t("settings.themeNames.orange"),
    slate: t("settings.themeNames.slate"),
    sage: t("settings.themeNames.sage"),
    taupe: t("settings.themeNames.taupe"),
    mauve: t("settings.themeNames.mauve"),
    mist: t("settings.themeNames.mist"),
    dusty: t("settings.themeNames.dusty"),
    olive: t("settings.themeNames.olive"),
  };

  return (
    <Card variant="flat" padding="md">
      <h2 className="mb-3 text-sm font-semibold text-gray-700">{t("settings.themeColor")}</h2>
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
            style={{ "--tw-ring-color": theme.colors[500] } as CSSProperties}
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
