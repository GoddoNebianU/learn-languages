import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { AppearanceSection } from "@/pages/settings/appearance-section";
import { settingsRoute } from "@/routes/settings";

export const settingsAppearanceRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "appearance",
  component: SettingsAppearancePage,
});

function SettingsAppearancePage() {
  const { t } = useTranslation();
  return (
    <SettingsContent
      title={t("settings.sectionAppearance")}
      description={t("settings.sectionAppearanceDesc")}
    >
      <AppearanceSection />
    </SettingsContent>
  );
}
