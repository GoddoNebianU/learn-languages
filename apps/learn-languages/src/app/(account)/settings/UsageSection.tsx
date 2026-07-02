"use client";

import { useEffect, useState } from "react";
import { actionGetUsage } from "@/modules/rate-limit/rate-limit-action";

export function UsageSection() {
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);

  useEffect(() => {
    actionGetUsage().then((res) => {
      if (res.success && res.data) setUsage(res.data);
    });
  }, []);

  if (!usage) return null;

  const pct = usage.limit > 0 ? Math.min(100, (usage.used / usage.limit) * 100) : 0;
  const color = pct < 60 ? "bg-success-500" : pct < 90 ? "bg-amber-500" : "bg-error-500";

  return (
    <div className="mt-8">
      <h2 className="mb-1 text-lg font-semibold text-gray-800">AI Usage Today</h2>
      <p className="mb-3 text-sm text-gray-500">
        Fresh AI calls (translate, dictionary, TTS). Cached results don&apos;t count.
      </p>

      <div className="max-w-md rounded-lg border border-gray-200 p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-gray-700">
            {usage.used} / {usage.limit}
          </span>
          <span className="text-gray-500">{usage.remaining} remaining</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
