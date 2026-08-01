"use client";

import React from "react";
import { X } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { cn } from "@goddonebianu/design-system/cn";

export interface FloatingPanelProps {
  header: React.ReactNode;
  actions?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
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
          <IconButton onClick={onClose} aria-label="Close">
            <X size={18} />
          </IconButton>
        </div>
      </div>
      {children}
    </div>
  );
}
