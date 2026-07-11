"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/PageHeader";
import { AppearanceSection } from "./AppearanceSection";
import { LearningSection } from "./LearningSection";
import { UsageSection } from "./UsageSection";
import { ApiKeysSection } from "./ApiKeysSection";

export default function SettingsPage() {
  const t = useTranslations("settings");

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <AppearanceSection />
      <LearningSection />
      <UsageSection />
      <ApiKeysSection />
    </>
  );
}
