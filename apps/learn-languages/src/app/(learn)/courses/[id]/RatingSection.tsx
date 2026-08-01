"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatDate } from "@/lib/format-date";
import { safeActionLoad } from "@/lib/action-loader";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Card } from "@goddonebianu/design-system/card";
import { Button } from "@goddonebianu/design-system/button";
import { Textarea } from "@goddonebianu/design-system/textarea";
import {
  actionGetCourseRating,
  actionSubmitRating,
} from "@/modules/course/course-community-action";

interface RatingData {
  id: number;
  rating: number;
  review: string | null;
  createdAt: Date;
  user: { username: string | null; displayUsername: string | null };
}

interface RatingSectionProps {
  courseId: string;
}

export function RatingSection({ courseId }: RatingSectionProps) {
  const t = useTranslations("courses.rating");
  const tc = useTranslations("common");
  const [data, setData] = useState<{
    average: number;
    count: number;
    ratings: RatingData[];
  } | null>(null);
  const [myRating, setMyRating] = useState(0);
  const [myReview, setMyReview] = useState("");
  const [hover, setHover] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void safeActionLoad(actionGetCourseRating(courseId), (d) => setData(d as typeof data), {
      onError: () => toast.error(tc("loadFailed")),
    });
  }, [courseId, tc]);

  const handleSubmit = async () => {
    if (myRating === 0) return;
    setSubmitting(true);
    const res = await actionSubmitRating({
      courseId,
      rating: myRating,
      review: myReview.trim() || undefined,
    });
    if (res.success) {
      toast.success(t("submitted"));
      setMyRating(0);
      setMyReview("");
      void safeActionLoad(actionGetCourseRating(courseId), (d) => setData(d as typeof data), {
        onError: () => toast.error(tc("loadFailed")),
      });
    }
    setSubmitting(false);
  };

  return (
    <VStack gap={4} align="stretch">
      {data && data.count > 0 && (
        <HStack gap={3} align="center">
          <span className="text-3xl font-bold text-gray-900">{data.average}</span>
          <VStack gap={0}>
            <HStack gap={0}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={16}
                  className={
                    s <= Math.round(data.average)
                      ? "fill-amber-400 text-amber-400"
                      : "text-gray-300"
                  }
                />
              ))}
            </HStack>
            <span className="text-xs text-gray-500">{t("count", { count: data.count })}</span>
          </VStack>
        </HStack>
      )}

      <Card variant="bordered" padding="md">
        <VStack gap={3} align="stretch">
          <span className="text-sm font-semibold text-gray-700">{t("yourRating")}</span>
          <HStack gap={1}>
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onMouseEnter={() => setHover(s)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setMyRating(s)}
              >
                <Star
                  size={24}
                  className={
                    (hover || myRating) >= s
                      ? "fill-amber-400 text-amber-400 transition-colors"
                      : "text-gray-300 transition-colors hover:text-amber-300"
                  }
                />
              </button>
            ))}
          </HStack>
          {myRating > 0 && (
            <>
              <Textarea
                variant="bordered"
                value={myReview}
                onChange={(e) => setMyReview(e.target.value)}
                placeholder={t("reviewPlaceholder")}
                rows={3}
              />
              <Button variant="default" size="sm" loading={submitting} onClick={handleSubmit}>
                {t("submit")}
              </Button>
            </>
          )}
        </VStack>
      </Card>

      {data && data.ratings.length > 0 && (
        <VStack gap={2} align="stretch">
          {data.ratings
            .filter((r) => r.review)
            .map((r) => (
              <Card key={r.id} variant="bordered" padding="sm">
                <VStack gap={1} align="stretch">
                  <HStack gap={2} align="center">
                    <HStack gap={0}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={12}
                          className={
                            s <= r.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"
                          }
                        />
                      ))}
                    </HStack>
                    <span className="text-xs font-medium text-gray-600">
                      {r.user.displayUsername || r.user.username || "Anonymous"}
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(r.createdAt)}</span>
                  </HStack>
                  <p className="text-sm text-gray-700">{r.review}</p>
                </VStack>
              </Card>
            ))}
        </VStack>
      )}
    </VStack>
  );
}
