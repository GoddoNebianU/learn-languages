import { MessageSquare, Send, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { formatDate } from "@/lib/format-date";
import { useAuthToast } from "@/lib/use-auth-toast";
import { courseCommentListSchema, type CourseComment } from "@/features/courses/types";

interface CommentSectionProps {
  courseId: string;
  chapterItemId?: string;
  currentUserId?: string | null;
}

export function CommentSection({ courseId, chapterItemId, currentUserId }: CommentSectionProps) {
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const [comments, setComments] = useState<CourseComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const result = await callAction<unknown>("getCourseComments", {
        courseId,
        chapterItemId,
      });
      const data = parseActionData(courseCommentListSchema, result);
      if (data) setComments(data);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [courseId, chapterItemId]);

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      const result = await callAction("addComment", {
        courseId,
        content: content.trim(),
        chapterItemId,
      });
      if (result.success) {
        setContent("");
        await load();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const result = await callAction("deleteComment", { commentId: id });
      if (result.success) await load();
      else handleResultMessage(result.message);
    } catch (error) {
      handleError(error, t("common.unknownError"));
    }
  };

  return (
    <VStack gap={3} align="stretch">
      <HStack gap={2} align="center">
        <MessageSquare size={18} className="text-gray-500" />
        <span className="text-sm font-semibold text-gray-700">
          {comments.length > 0
            ? t("courses.comment.count", { count: comments.length })
            : t("courses.comment.noComments")}
        </span>
      </HStack>

      <HStack gap={2} align="center">
        <Input
          variant="bordered"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void handleSubmit();
          }}
          placeholder={t("courses.comment.placeholder")}
          containerClassName="flex-1"
        />
        <Button
          variant="default"
          size="sm"
          loading={submitting}
          onClick={() => void handleSubmit()}
        >
          <Send size={14} />
        </Button>
      </HStack>

      {loading ? null : comments.length === 0 ? null : (
        <VStack gap={2} align="stretch">
          {comments.map((comment) => (
            <Card key={comment.id} variant="bordered" padding="sm">
              <HStack gap={2} align="start">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
                  {(
                    (comment.user.displayUsername || comment.user.username || "?").charAt(0) || "?"
                  ).toUpperCase()}
                </div>
                <VStack gap={1} align="stretch" className="flex-1">
                  <HStack gap={2} align="center">
                    <span className="text-xs font-semibold text-gray-700">
                      {comment.user.displayUsername ||
                        comment.user.username ||
                        t("user_profile.anonymous")}
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
                  </HStack>
                  <p className="text-sm text-gray-800">{comment.content}</p>
                </VStack>
                {currentUserId && currentUserId === comment.userId && (
                  <IconButton
                    size={20}
                    className="text-gray-300 hover:text-error-500"
                    onClick={() => void handleDelete(comment.id)}
                    aria-label={t("courses.comment.delete")}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                )}
              </HStack>
            </Card>
          ))}
        </VStack>
      )}
    </VStack>
  );
}
