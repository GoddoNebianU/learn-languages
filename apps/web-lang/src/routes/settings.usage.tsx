import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { SignInPrompt } from "@/components/settings/sign-in-prompt";
import { useSession } from "@/lib/queries";
import { settingsRoute } from "@/routes/settings";
import { UsageSection } from "@/features/settings/components/usage-section";

export const settingsUsageRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "usage",
  component: SettingsUsagePage,
});

function SettingsUsagePage() {
  const { t } = useTranslation();
  const session = useSession();

  return (
    <SettingsContent
      title={t("settings.sectionUsage")}
      description={t("settings.sectionUsageDesc")}
    >
      {session.user ? (
        <UsageSection />
      ) : (
        <SignInPrompt
          requireAuth={t("settings.requireAuth")}
          signIn={t("settings.nav.signIn")}
          redirectPath="/settings/usage"
        />
      )}
    </SettingsContent>
  );
}
