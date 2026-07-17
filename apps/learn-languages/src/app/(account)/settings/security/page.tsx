import { getTranslations } from "next-intl/server";
import { actionGetCurrentUserProfile } from "@/modules/auth/auth-action";
import { SettingsContent } from "../SettingsContent";
import { SignInPrompt } from "../SignInPrompt";
import { SecuritySection } from "./SecuritySection";

export default async function SecuritySettingsPage() {
  const tEdit = await getTranslations("user_profile.edit");
  const tSettings = await getTranslations("settings");
  const result = await actionGetCurrentUserProfile();
  const isAuthenticated = !!(result.success && result.data);

  return (
    <SettingsContent title={tEdit("securityTitle")} description={tEdit("securityDesc")}>
      {isAuthenticated ? (
        <SecuritySection />
      ) : (
        <SignInPrompt
          requireAuth={tSettings("requireAuth")}
          signIn={tSettings("nav.signIn")}
          redirectPath="/settings/security"
        />
      )}
    </SettingsContent>
  );
}
