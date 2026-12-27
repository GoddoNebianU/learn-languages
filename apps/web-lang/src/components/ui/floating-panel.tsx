/**
 * Panel shell used by the floating dictionary and sentence-explainer views.
 */
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { t } from "@/lib/i18n";

import { IconButton } from "@/ui/icon-button";
import { cn } from "@/ui/cn";

export interface FloatingPanelProps {
  header: ReactNode;
  actions?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export function FloatingPanel({
  header,
  actions,
  onClose,
  children,
  className,
}: FloatingPanelProps) {
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-xl bg-card shadow-xl",
        className
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2">{header}</div>
        <div className="flex items-center gap-1">
          {actions}
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <X size={18} />
          </IconButton>
        </div>
      </div>
      {children}
    </div>
  );
}
