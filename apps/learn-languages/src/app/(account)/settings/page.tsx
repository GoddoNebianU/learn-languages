import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { actionGetCurrentUserProfile } from "@/modules/auth/auth-action";
import { ProfileEditor } from "./ProfileEditor";
import { AppearanceSection } from "./AppearanceSection";
import { LearningSection } from "./LearningSection";
import { UsageSection } from "./UsageSection";
import { ApiKeysSection } from "./ApiKeysSection";

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const profileResult = await actionGetCurrentUserProfile();
  const profile = profileResult.success && profileResult.data ? profileResult.data : null;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {profile && (
        <ProfileEditor
          initialDisplayUsername={profile.displayUsername}
          initialBio={profile.bio}
          initialImage={profile.image}
        />
      )}
      <AppearanceSection />
      <LearningSection />
      <UsageSection />
      <ApiKeysSection />
    </>
  );
}
