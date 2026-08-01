import { z } from "zod";

/**
 * Output of the text-explanation AI operation — a Markdown string containing
 * four sections (## 翻译 / ## 句型句式 / ## 逐词分析 / ## 补充讲解).
 *
 * Markdown (not structured JSON) so the result can stream incrementally to the
 * client and render progressively. Registered in OPERATION_SCHEMAS so cached
 * reads are validated.
 */
export type ServiceOutputExplain = string;

export const serviceOutputExplainSchema: z.ZodType<ServiceOutputExplain> = z.string().min(1);
