import type { ReactNode } from "react";

interface SettingsContentProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/** 设置页右侧内容壳。 */
export function SettingsContent({ title, description, children }: SettingsContentProps) {
  return (
    <div className="min-w-0">
      <div className="mb-6 border-b border-gray-200 pb-4">
        <h1 className="text-xl font-semibold text-gray-900 md:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      <div className="space-y-6">{children}</div>
    </div>
  );
}
