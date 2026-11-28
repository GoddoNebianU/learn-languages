import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { SignInPrompt } from "@/components/settings/sign-in-prompt";
import { useSession } from "@/lib/queries";
import { settingsRoute } from "@/routes/settings";
import { SecuritySection } from "@/features/settings/components/security-section";

export const settingsSecurityRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "security",
  component: SettingsSecurityPage,
});

function SettingsSecurityPage() {
  const { t } = useTranslation();
  const session = useSession();

  return (
    <SettingsContent
      title={t("user_profile.edit.securityTitle")}
      description={t("user_profile.edit.securityDesc")}
    >
      {session.user ? (
        <SecuritySection />
      ) : (
        <SignInPrompt
          requireAuth={t("settings.requireAuth")}
          signIn={t("settings.nav.signIn")}
          redirectPath="/settings/security"
        />
      )}
    </SettingsContent>
  );
}
