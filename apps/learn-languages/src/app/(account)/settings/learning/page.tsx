import { getTranslations } from "next-intl/server";
import { SettingsContent } from "../SettingsContent";
import { LearningSection } from "./LearningSection";

export default async function LearningSettingsPage() {
  const t = await getTranslations("settings");
  return (
    <SettingsContent title={t("sectionLearning")} description={t("sectionLearningDesc")}>
      <LearningSection />
    </SettingsContent>
  );
}
