"use client";
/* ==========================================================================
 * chapter-meta.tsx — 章节元信息共享组件（Stars 重要度 + Badges 题型徽标）
 *
 * 抽自 ChapterList.tsx 与 OutlineClient.tsx 的重复定义。
 * - Stars：5 颗 lucide Star（前 n 颗填充，其余描边）替代旧 Unicode "★"
 * - Badges：design-system <Badge> 替代旧 .badge[data-type] CSS 类
 *
 * 题型徽标的展示文案（判断 / 填空 / …）取自 messages.topicTypes，按 topic.key
 * 查表；TOPIC_TYPES 仍提供语义 type（驱动 Badge variant，与 locale 无关）。
 * ========================================================================== */
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import type { TopicRef } from "../data/types";
import { TOPIC_TYPES } from "../data/syllabus";

type BadgeVariant = "neutral" | "primary" | "info" | "success" | "warning" | "error";

/** 题型 → Badge variant 映射（替代旧 --tag-* 自定义色，统一走设计系统语义色） */
const TAG_VARIANT_MAP: Record<string, BadgeVariant> = {
  judge: "warning",
  fill: "info",
  short: "success",
  comp: "neutral",
  calc: "primary",
  design: "error",
};

/** 章节重要度星标（共 5 颗，前 n 颗高亮，其余暗淡） */
export function Stars({ n }: { n: number }) {
  const tOutline = useTranslations("outline");
  return (
    <span
      className="chapter__stars"
      style={{ display: "inline-flex", gap: 1 }}
      aria-label={tOutline("importanceAria", { n })}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={12}
          strokeWidth={1.5}
          fill={i < n ? "currentColor" : "none"}
          className={i < n ? "" : "dim"}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

/** 章节题型徽标组（映射到 design-system Badge 语义变体；文案走 i18n） */
export function Badges({ topics }: { topics: TopicRef[] }) {
  const tTopicTypes = useTranslations("topicTypes");
  return (
    <>
      {topics.map((topic, i) => {
        const meta = TOPIC_TYPES[topic.key];
        const variant = TAG_VARIANT_MAP[meta?.type ?? "fill"] ?? "neutral";
        return (
          <Badge key={i} variant={variant} size="sm">
            {tTopicTypes(topic.key)} {topic.range}
          </Badge>
        );
      })}
    </>
  );
}
