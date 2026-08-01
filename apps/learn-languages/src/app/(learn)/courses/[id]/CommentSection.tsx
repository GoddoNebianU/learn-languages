"use client";

import { useEffect, useState } from "react";
import { Star, MessageSquare, Send, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatDate } from "@/lib/format-date";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Card } from "@goddonebianu/design-system/card";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import {
  actionGetCourseComments,
  actionAddComment,
  actionDeleteComment,
} from "@/modules/course/course-community-action";

interface CommentData {
  id: string;
  content: string;
  createdAt: Date;
  userId: string;
  user: { username: string | null; displayUsername: string | null };
}

interface CommentSectionProps {
  courseId: string;
  chapterItemId?: string;
  currentUserId?: string | null;
}

export function CommentSection({ courseId, chapterItemId, currentUserId }: CommentSectionProps) {
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const t = useTranslations("courses.comment");

  const load = () => {
    actionGetCourseComments(courseId, chapterItemId)
      .then((res) => {
        if (res.success && res.data) setComments(res.data as CommentData[]);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [courseId, chapterItemId, load]);

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setSubmitting(true);
    const res = await actionAddComment({ courseId, content: content.trim(), chapterItemId });
    if (res.success) {
      setContent("");
      load();
    } else {
      toast.error(res.message);
    }
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    const res = await actionDeleteComment(id);
    if (res.success) load();
  };

  return (
    <VStack gap={3} align="stretch">
      <HStack gap={2} align="center">
        <MessageSquare size={18} className="text-gray-500" />
        <span className="text-sm font-semibold text-gray-700">
          {comments.length > 0 ? t("count", { count: comments.length }) : t("noComments")}
        </span>
      </HStack>

      <HStack gap={2} align="center">
        <Input
          variant="bordered"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          placeholder={t("placeholder")}
          containerClassName="flex-1"
        />
        <Button variant="default" size="sm" loading={submitting} onClick={handleSubmit}>
          <Send size={14} />
        </Button>
      </HStack>

      {loading ? null : comments.length === 0 ? null : (
        <VStack gap={2} align="stretch">
          {comments.map((c) => (
            <Card key={c.id} variant="bordered" padding="sm">
              <HStack gap={2} align="start">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-semibold text-primary-700">
                  {(c.user.displayUsername || c.user.username || "?")[0].toUpperCase()}
                </div>
                <VStack gap={1} align="stretch" className="flex-1">
                  <HStack gap={2} align="center">
                    <span className="text-xs font-semibold text-gray-700">
                      {c.user.displayUsername || c.user.username || "Anonymous"}
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(c.createdAt)}</span>
                  </HStack>
                  <p className="text-sm text-gray-800">{c.content}</p>
                </VStack>
                {currentUserId && currentUserId === c.userId && (
                  <IconButton
                    size={20}
                    className="text-gray-300 hover:text-error-500"
                    onClick={() => handleDelete(c.id)}
                    aria-label={t("delete")}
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
