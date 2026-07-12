"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BarChart3 } from "lucide-react";
import { actionGetUsage } from "@/modules/rate-limit/rate-limit-action";
import { SettingsSection } from "./SettingsSection";

export function UsageSection() {
  const t = useTranslations("settings");
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);

  useEffect(() => {
    actionGetUsage().then((res) => {
      if (res.success && res.data) setUsage(res.data);
    }).catch(() => {});
  }, []);

  if (!usage) return null;

  const pct = usage.limit > 0 ? Math.min(100, (usage.used / usage.limit) * 100) : 0;
  const color = pct < 60 ? "bg-success-500" : pct < 90 ? "bg-amber-500" : "bg-error-500";

  return (
    <SettingsSection
      icon={<BarChart3 size={18} />}
      title={t("sectionUsage")}
      description={t("sectionUsageDesc")}
    >
      <div className="max-w-md rounded-lg border border-gray-200 p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-gray-700">
            {usage.used} / {usage.limit}
          </span>
          <span className="text-gray-500">
            {t("usageRemaining", { count: usage.remaining })}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </SettingsSection>
  );
}
