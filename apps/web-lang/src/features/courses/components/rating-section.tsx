import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { Textarea } from "@goddonebianu/design-system/textarea";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { formatDate } from "@/lib/format-date";
import { useAuthToast } from "@/lib/use-auth-toast";
import { courseRatingSchema, type CourseRatingData } from "@/features/courses/types";

interface RatingSectionProps {
  courseId: string;
}

export function RatingSection({ courseId }: RatingSectionProps) {
  const { t } = useTranslation();
  const { handleResultMessage } = useAuthToast();
  const [data, setData] = useState<CourseRatingData | null>(null);
  const [myRating, setMyRating] = useState(0);
  const [myReview, setMyReview] = useState("");
  const [hover, setHover] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadRatings = async () => {
    try {
      const result = await callAction<unknown>("getCourseRating", { courseId });
      const parsed = parseActionData(courseRatingSchema, result);
      if (parsed) setData(parsed);
    } catch {
      toast.error(t("common.loadFailed"));
    }
  };

  useEffect(() => {
    void loadRatings();
  }, [courseId]);

  const handleSubmit = async () => {
    if (myRating === 0) return;
    setSubmitting(true);
    try {
      const result = await callAction("submitRating", {
        courseId,
        rating: myRating,
        review: myReview.trim() || undefined,
      });
      if (result.success) {
        toast.success(t("courses.rating.submitted"));
        setMyRating(0);
        setMyReview("");
        await loadRatings();
      } else {
        handleResultMessage(result.message);
      }
    } catch {
      toast.error(t("common.loadFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <VStack gap={4} align="stretch">
      {data && data.count > 0 && (
        <HStack gap={3} align="center">
          <span className="text-3xl font-bold text-gray-900">{data.average}</span>
          <VStack gap={0}>
            <HStack gap={0}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={16}
                  className={
                    star <= Math.round(data.average)
                      ? "fill-amber-400 text-amber-400"
                      : "text-gray-300"
                  }
                />
              ))}
            </HStack>
            <span className="text-xs text-gray-500">
              {t("courses.rating.count", { count: data.count })}
            </span>
          </VStack>
        </HStack>
      )}

      <Card variant="bordered" padding="md">
        <VStack gap={3} align="stretch">
          <span className="text-sm font-semibold text-gray-700">
            {t("courses.rating.yourRating")}
          </span>
          <HStack gap={1}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHover(star)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setMyRating(star)}
              >
                <Star
                  size={24}
                  className={
                    (hover || myRating) >= star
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
                onChange={(event) => setMyReview(event.target.value)}
                placeholder={t("courses.rating.reviewPlaceholder")}
                rows={3}
              />
              <Button
                variant="default"
                size="sm"
                loading={submitting}
                onClick={() => void handleSubmit()}
              >
                {t("courses.rating.submit")}
              </Button>
            </>
          )}
        </VStack>
      </Card>

      {data && data.ratings.length > 0 && (
        <VStack gap={2} align="stretch">
          {data.ratings
            .filter((rating) => rating.review)
            .map((rating) => (
              <Card key={rating.id} variant="bordered" padding="sm">
                <VStack gap={1} align="stretch">
                  <HStack gap={2} align="center">
                    <HStack gap={0}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={12}
                          className={
                            star <= rating.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-gray-300"
                          }
                        />
                      ))}
                    </HStack>
                    <span className="text-xs font-medium text-gray-600">
                      {rating.user.displayUsername ||
                        rating.user.username ||
                        t("user_profile.anonymous")}
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(rating.createdAt)}</span>
                  </HStack>
                  <p className="text-sm text-gray-700">{rating.review}</p>
                </VStack>
              </Card>
            ))}
        </VStack>
      )}
    </VStack>
  );
}
