import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/lib/queries";
import { t } from "@/lib/i18n";

import { Card } from "@/ui/card";

import { callAction } from "@/lib/api";

import { usageSchema } from "@/features/settings/types";

export function UsageSection() {
  const { user } = useSession();
  const { data: usage, isError } = useQuery({
    queryKey: ["usage", user?.id],
    enabled: !!user,
    staleTime: 0,
    queryFn: async () => usageSchema.parse((await callAction("getUsage")).data),
  });
  if (isError) return <p role="alert">{t("common.loadFailed")}</p>;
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
