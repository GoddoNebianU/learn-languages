import z from "zod";

// ─── LLM ─────────────────────────────────────────────────
export const llmSchema = z.object({
  apiKey: z.string(),
  apiUrl: z.string(),
  modelName: z.string(),
});
export type LlmConfig = z.infer<typeof llmSchema>;

// ─── TTS ─────────────────────────────────────────────────
export const ttsSchema = z.object({
  apiKey: z.string(),
});
export type TtsConfig = z.infer<typeof ttsSchema>;

// ─── 限流 ──────────────────────────────────────────
export const rateLimitSchema = z.object({
  dailyLimit: z.number(),
});
export type RateLimitConfig = z.infer<typeof rateLimitSchema>;

// ─── 完整服务 ───────────────────────────────────────
export const servicesSchema = z.object({
  llm: llmSchema.optional().default({ apiKey: "", apiUrl: "", modelName: "" }),
  tts: ttsSchema.optional().default({ apiKey: "" }),
  rateLimit: rateLimitSchema.optional().default({ dailyLimit: 30 }),
});
export type Services = z.infer<typeof servicesSchema>;

// ─── 能力 ────────────────────────────────────────────
export const CAPABILITY_KEYS = ["signup", "userProfile", "social", "email"] as const;
export type CapabilityKey = (typeof CAPABILITY_KEYS)[number];

export const DEFAULT_CAPABILITIES: Record<CapabilityKey, boolean> = {
  signup: true,
  userProfile: true,
  social: true,
  email: true,
};

// ─── 服务默认值（规范来源——与 schema @default 保持同步）──
export const DEFAULT_SERVICES: Services = {
  llm: {
    apiKey: "",
    apiUrl: "https://api.deepseek.com/chat/completions",
    modelName: "deepseek-v4-flash",
  },
  tts: { apiKey: "" },
  rateLimit: { dailyLimit: 30 },
};

// ─── 带优雅回退的安全 parser ──────────────────
export function safeParseServices(raw: unknown): Services {
  const result = servicesSchema.safeParse(raw);
  if (result.success) return result.data;
  return DEFAULT_SERVICES;
}
