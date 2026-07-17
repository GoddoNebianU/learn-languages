import { getTranslations } from "next-intl/server";
import { SettingsContent } from "../SettingsContent";
import { AppearanceSection } from "./AppearanceSection";

export default async function AppearanceSettingsPage() {
  const t = await getTranslations("settings");
  return (
    <SettingsContent title={t("sectionAppearance")} description={t("sectionAppearanceDesc")}>
      <AppearanceSection />
    </SettingsContent>
  );
}
