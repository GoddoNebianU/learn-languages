"use client";

import { ReactNode } from "react";
import { Card } from "@/design-system/card";

interface SettingsSectionProps {
  icon: ReactNode;
  title: string;
  description?: ReactNode;
  /** 额外的头部右侧内容（如外链） */
  headerExtra?: ReactNode;
  children: ReactNode;
}

/**
 * 设置页分类卡片容器。
 *
 * 统一分类区块的视觉结构：图标 + 标题 + 描述 + 内容。
 */
export function SettingsSection({ icon, title, description, headerExtra, children }: SettingsSectionProps) {
  return (
    <Card variant="bordered" padding="md" className="mb-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500">
            {icon}
          </span>
          <div>
            <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-gray-500">{description}</p>}
          </div>
        </div>
        {headerExtra}
      </div>
      {children}
    </Card>
  );
}
