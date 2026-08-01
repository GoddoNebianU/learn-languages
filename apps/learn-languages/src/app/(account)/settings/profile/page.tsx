import { getTranslations } from "next-intl/server";
import { actionGetCurrentUserProfile } from "@/modules/auth/auth-action";
import { SettingsContent } from "../SettingsContent";
import { SignInPrompt } from "../SignInPrompt";
import { ProfileSection } from "./ProfileSection";

export default async function ProfileSettingsPage() {
  const tEdit = await getTranslations("user_profile.edit");
  const tSettings = await getTranslations("settings");
  const result = await actionGetCurrentUserProfile();
  const profile = result.success && result.data ? result.data : null;

  return (
    <SettingsContent title={tEdit("profileTitle")} description={tEdit("profileDesc")}>
      {profile ? (
        <ProfileSection
          initialDisplayUsername={profile.displayUsername}
          initialBio={profile.bio}
          initialImage={profile.image}
        />
      ) : (
        <SignInPrompt
          requireAuth={tSettings("requireAuth")}
          signIn={tSettings("nav.signIn")}
          redirectPath="/settings/profile"
        />
      )}
    </SettingsContent>
  );
}
