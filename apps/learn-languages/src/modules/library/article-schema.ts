import { z } from "zod";

/**
 * 资源库文章 JSON 文件的规范 schema。
 *
 * 唯一真源——运行时加载器（src/modules/library/library-data.ts）和生成脚本
 * （scripts/library-gen/library-types.ts）都 import 它，因此生成产物始终与加载器
 * 校验的内容一致（与 course-content-schemas 相同的模式）。
 *
 * 每篇文章只有一种语言：不含翻译、IPA、注释或讲解。`paragraphs` 驱动逐段 TTS；
 * `gender` 决定整篇及逐段朗读的朗读者音色。
 */
export const articleSchema = z.object({
  /** URL 安全的 slug；同时也是 JSON 文件名（如 "spring-festival"）。 */
  slug: z.string(),
  /** 文章标题，以文章自身语言书写。 */
  title: z.string(),
  /** 文章语言的显示名，用于列表 / 筛选（如 "Uyghur"）。 */
  language: z.string(),
  /** 1-2 句摘要，用于列表卡片，以文章自身语言书写。 */
  excerpt: z.string(),
  /** TTS 朗读者音色。 */
  gender: z.enum(["male", "female"]),
  /** 正文，每段一个字符串（驱动逐段 TTS）。 */
  paragraphs: z.array(z.string()).min(1),
  /** 主题 / 分类标签，用于列表分组（如 "Culture"）。可选。 */
  topic: z.string().optional(),
  /** ISO 日期字符串，用于展示排序。可选。 */
  createdAt: z.string().optional(),
});

export type Article = z.infer<typeof articleSchema>;

/** 完整文章，附带按约定推导的封面插图（若 PNG 存在）。 */
export type ArticleDetail = Article & {
  illustration?: { path: string; alt: string };
};

/** 裁剪后的列表摘要（无正文）——列表页接收的内容。 */
export type ArticleSummary = {
  slug: string;
  title: string;
  language: string;
  excerpt: string;
  topic?: string;
  createdAt?: string;
  /** 当 public/library/{slug}.png 存在封面插图 PNG 时为 true。 */
  hasIllustration: boolean;
};
