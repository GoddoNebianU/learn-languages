/**
 * Lesson progress wiring: mark viewed once on mount, mark completed from the
 * action bar, and keep the lesson status + streak fresh.
 *
 * Guest hits on the completion button use the shared login toast; background
 * `markLessonViewed` is skipped for guests to avoid pointless 401s.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useAuthToast } from "@/lib/use-auth-toast";
import { courseProgressSchema, streakSchema } from "@/features/courses/types";

interface UseLessonProgressParams {
  courseId: string;
  itemId: string;
  isLoggedIn: boolean;
}

interface ProgressSnapshot {
  completed: boolean;
  streak: number | null;
}

export function useLessonProgress({ courseId, itemId, isLoggedIn }: UseLessonProgressParams) {
  const { t } = useTranslation();
  const { showLoginToast, handleResultMessage, handleError } = useAuthToast();
  const [viewed, setViewed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [streak, setStreak] = useState<number | null>(null);
  const [marking, setMarking] = useState(false);
  const markedItemRef = useRef<string | null>(null);

  async function readProgress(): Promise<ProgressSnapshot> {
    const [progressResult, streakResult] = await Promise.all([
      callAction<unknown>("getCourseProgress", { courseId }),
      callAction<unknown>("getStreak"),
    ]);

    const progress = parseActionData(courseProgressSchema, progressResult);
    const streakData = parseActionData(streakSchema, streakResult);

    return {
      completed:
        progress?.items.some((item) => item.id === itemId && item.status === "COMPLETED") ?? false,
      streak: streakData?.currentStreak ?? null,
    };
  }

  useEffect(() => {
    if (!isLoggedIn) {
      setViewed(false);
      setCompleted(false);
      setStreak(null);
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        const snapshot = await readProgress();
        if (cancelled) return;
        setCompleted(snapshot.completed);
        setStreak(snapshot.streak);
      } catch {
        // Progress/streak are non-critical: the reader stays usable offline.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [courseId, itemId, isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn || markedItemRef.current === itemId) return;
    // Record before the request so StrictMode's double effect cannot double-post.
    markedItemRef.current = itemId;

    (async () => {
      try {
        const result = await callAction("markLessonViewed", { itemId });
        if (result.success) setViewed(true);
      } catch {
        // A missed view update must not interrupt reading.
      }
    })();
  }, [itemId, isLoggedIn]);

  const markCompleted = async (): Promise<void> => {
    if (!isLoggedIn) {
      showLoginToast();
      return;
    }

    setMarking(true);
    try {
      const result = await callAction("markLessonCompleted", { itemId });
      if (!result.success) {
        handleResultMessage(result.message, t("common.unknownError"), result.code);
        return;
      }

      setCompleted(true);
      const snapshot = await readProgress();
      setCompleted(snapshot.completed);
      setStreak(snapshot.streak);
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setMarking(false);
    }
  };

  return { viewed, completed, streak, marking, markCompleted };
}
