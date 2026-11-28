import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@goddonebianu/design-system/cn";

interface StatusMessageProps {
  icon: LucideIcon;
  tone?: "neutral" | "success" | "warning";
  children: ReactNode;
}

const TONE_CLASS = {
  neutral: "bg-muted text-foreground-secondary",
  success: "bg-success-50 text-success-700",
  warning: "bg-warning-50 text-warning-700",
} as const;

export function StatusMessage({
  icon: Icon,
  tone = "neutral",
  children,
}: StatusMessageProps) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span
        className={cn(
          "grid h-12 w-12 place-items-center rounded-full",
          TONE_CLASS[tone],
        )}
      >
        <Icon size={22} aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        {children}
      </div>
    </div>
  );
}
