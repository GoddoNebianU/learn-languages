import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { usageSchema, type Usage } from "@/features/settings/types";

export function UsageSection() {
  const { t } = useTranslation();
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getUsage");
        const data = parseActionData(usageSchema, result);
        if (!cancelled) setUsage(data);
      } catch {
        if (!cancelled) setUsage(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!usage) return null;

  const percentage = usage.limit > 0 ? Math.min(100, (usage.used / usage.limit) * 100) : 0;
  const color =
    percentage < 60 ? "bg-success-500" : percentage < 90 ? "bg-amber-500" : "bg-error-500";

  return (
    <Card variant="flat" padding="md">
      <div className="max-w-md">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-gray-700">
            {usage.used} / {usage.limit}
          </span>
          <span className="text-gray-500">
            {t("settings.usageRemaining", { count: usage.remaining })}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
          <div
            className={`h-full rounded-full transition-all ${color}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </Card>
  );
}
