import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { SettingsContent } from "@/components/settings/settings-content";
import { SignInPrompt } from "@/components/settings/sign-in-prompt";
import { useSession } from "@/lib/queries";
import { settingsRoute } from "@/routes/settings";
import { ApiKeysSection } from "@/features/settings/components/api-keys-section";

export const settingsApiKeysRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "api-keys",
  component: SettingsApiKeysPage,
});

function SettingsApiKeysPage() {
  const { t } = useTranslation();
  const session = useSession();

  return (
    <SettingsContent
      title={t("settings.apiKeys.title")}
      description={t("settings.apiKeys.subtitle")}
    >
      {session.user ? (
        <ApiKeysSection />
      ) : (
        <SignInPrompt
          requireAuth={t("settings.requireAuth")}
          signIn={t("settings.nav.signIn")}
          redirectPath="/settings/api-keys"
        />
      )}
    </SettingsContent>
  );
}
