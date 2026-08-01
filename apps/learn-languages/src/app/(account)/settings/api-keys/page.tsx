import { getTranslations } from "next-intl/server";
import { SettingsContent } from "../SettingsContent";
import { ApiKeysSection } from "./ApiKeysSection";

export default async function ApiKeysSettingsPage() {
  const t = await getTranslations("settings");
  return (
    <SettingsContent title={t("apiKeys.title")} description={t("apiKeys.subtitle")}>
      <ApiKeysSection />
    </SettingsContent>
  );
}
