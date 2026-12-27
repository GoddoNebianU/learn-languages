import { useState, type CSSProperties } from "react";
import { t } from "@/lib/i18n";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { applyTheme, themes, selectedTheme } from "@/lib/theme";
export function AppearanceSection() {
  const [currentTheme, setTheme] = useState(selectedTheme);
  return (
    <Card variant="flat" padding="md">
      <h2 className="mb-3 text-sm font-semibold text-gray-700">{t("settings.themeColor")}</h2>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
        {themes.map((theme) => (
          <Button
            key={theme.id}
            variant="secondary"
            onClick={() => setTheme(applyTheme(theme))}
            className={cn(
              "group relative flex h-auto flex-col items-center gap-2 rounded-lg p-2 transition-all",
              currentTheme.id === theme.id ? "ring-2 ring-offset-2" : "hover:bg-gray-50"
            )}
            style={{ "--tw-ring-color": theme.colors[500] } as CSSProperties}
          >
            <div
              className="h-8 w-8 rounded-full shadow-md ring-1 ring-black/10"
              style={{ backgroundColor: theme.colors[500] }}
            />
            <span className="text-xs text-gray-600 group-hover:text-gray-900">
              {t(`settings.themeNames.${theme.id}`)}
            </span>
          </Button>
        ))}
      </div>
    </Card>
  );
}
