import { getTranslations } from "next-intl/server";
import { SettingsContent } from "../SettingsContent";
import { UsageSection } from "./UsageSection";

export default async function UsageSettingsPage() {
  const t = await getTranslations("settings");
  return (
    <SettingsContent title={t("sectionUsage")} description={t("sectionUsageDesc")}>
      <UsageSection />
    </SettingsContent>
  );
}
