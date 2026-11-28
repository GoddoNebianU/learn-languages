import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { settingsRoute } from "@/routes/settings";
import { ProfileSettingsForm } from "@/features/settings/components/profile-section";

export const settingsProfileRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "profile",
  component: SettingsProfilePage,
});

function SettingsProfilePage() {
  const { t } = useTranslation();
  return (
    <SettingsContent
      title={t("user_profile.edit.profileTitle")}
      description={t("user_profile.edit.profileDesc")}
    >
      <ProfileSettingsForm />
    </SettingsContent>
  );
}
