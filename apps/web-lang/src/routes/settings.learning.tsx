import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { LearningSection } from "@/pages/settings/learning-section";
import { settingsRoute } from "@/routes/settings";

export const settingsLearningRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "learning",
  component: SettingsLearningPage,
});

function SettingsLearningPage() {
  const { t } = useTranslation();
  return (
    <SettingsContent
      title={t("settings.sectionLearning")}
      description={t("settings.sectionLearningDesc")}
    >
      <LearningSection />
    </SettingsContent>
  );
}
