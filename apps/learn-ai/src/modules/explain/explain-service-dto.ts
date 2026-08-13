import { z } from "zod";

/**
 * 文本讲解 AI 操作的输出——一个 Markdown 字符串，含四个部分
 * （## 翻译 / ## 句型句式 / ## 逐词分析 / ## 补充讲解）。
 *
 * 用 Markdown（而非结构化 JSON），以便结果能增量流式到客户端并渐进渲染。已登记在
 * OPERATION_SCHEMAS，使缓存读取经过校验。
 */
export type ServiceOutputExplain = string;

export const serviceOutputExplainSchema: z.ZodType<ServiceOutputExplain> = z
  .string()
  .min(1);
