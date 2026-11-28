import { cn } from "@goddonebianu/design-system/cn";
import { Progress } from "@goddonebianu/design-system/progress";
import { Text } from "@goddonebianu/design-system/text";
import { useTranslation } from "@lernu/i18n/react";

interface AccuracyFormProps {
  accuracy: number[];
}

const CDEFGAB = "CDEFGAB";

export default function AccuracyForm({ accuracy }: AccuracyFormProps) {
  const { t } = useTranslation();
  return (
    <div className="w-full">
      <Text as="label" size="sm" weight="medium" tone="muted" className="mb-2">
        {t("common.accuracy")}
      </Text>
      <div className="grid grid-cols-7 gap-1.5">
        {accuracy.map((acc, index) => {
          const note = CDEFGAB[index];
          const displayValue = acc === -1 ? "—" : `${Math.round(acc)}%`;

          return (
            <div
              key={index}
              className={cn(
                "flex flex-col items-center justify-center rounded-md border border-border py-2",
                "transition-colors duration-250",
              )}
            >
              <span className="text-base font-bold text-card-foreground">
                {note}
              </span>
              <Progress
                value={acc === -1 ? 0 : acc}
                size="sm"
                showLabel={false}
                variant={
                  acc >= 80 ? "success" : acc >= 50 ? "warning" : "error"
                }
                aria-label={t("common.accuracy")}
                className="mt-1"
              />
              <span
                className={cn(
                  "mt-1 text-xs font-medium",
                  acc === -1 ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {displayValue}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
