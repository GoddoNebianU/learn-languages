import { z } from "zod";

/**
 * TTS 合成的输出：base64 编码的音频字节 + MIME content type。放在 tts.ts 之外
 * （"use server" 文件无法导出类型）。
 */
export type TtsOutput = {
  audio: string;
  contentType: string;
};

/** 校验从 AiCache 读取的缓存 TTS 结果的 schema。 */
export const ttsOutputSchema: z.ZodType<TtsOutput> = z.object({
  audio: z.string(),
  contentType: z.string(),
});
