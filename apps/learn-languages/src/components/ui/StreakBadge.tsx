"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { actionGetStreak } from "@/modules/course/course-progress-action";

export function StreakBadge() {
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    actionGetStreak().then((res) => {
      if (res.success && res.data) setStreak(res.data.currentStreak);
    });
  }, []);

  if (streak === 0) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-600">
      <Flame size={12} className="fill-orange-500 text-orange-500" />
      {streak}
    </span>
  );
}
