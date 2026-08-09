import { z } from "zod";
import { sharedTranslationResultSchema } from "@/shared/types/translator-type";
import { ttsOutputSchema } from "@/lib/ai/tts-types";
import { serviceOutputLookUpSchema } from "@/modules/dictionary/dictionary-service-dto";
import { serviceOutputExplainSchema } from "@/modules/explain/explain-service-dto";

/**
 * 可以流经 AI 缓存网关的每个 operation。把 callAI/getCached 收紧到这个联合类型，
 * 意味着拼写错误或未注册的 operation 是编译错误，而非静默缓存未命中。
 */
export type AiOperation = "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

/**
 * 每个 operation 对应一个 Zod schema。`satisfies Record<AiOperation, z.ZodType>`
 * 使编译器对「加到了上面的联合却漏了 schema」报错——「忘记校验」这种失败模式在结构
 * 上不可能发生。
 */
const OPERATION_SCHEMAS = {
  translate: sharedTranslationResultSchema,
  dictionary: serviceOutputLookUpSchema,
  ipa: z.string(),
  language: z.string(),
  tts: ttsOutputSchema,
  explain: serviceOutputExplainSchema,
} satisfies Record<AiOperation, z.ZodType>;

/**
 * 查找某 operation 的校验 schema。未知 operation 返回 undefined（防御性——调用方
 * 回退到不校验的读取，而非崩溃）。
 */
export function getOperationSchema(operation: string): z.ZodType | undefined {
  return OPERATION_SCHEMAS[operation as AiOperation];
}
