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

// ─── Rate Limit ──────────────────────────────────────────
export const rateLimitSchema = z.object({
  dailyLimit: z.number(),
});
export type RateLimitConfig = z.infer<typeof rateLimitSchema>;

// ─── Full Services ───────────────────────────────────────
export const servicesSchema = z.object({
  llm: llmSchema.optional().default({ apiKey: "", apiUrl: "", modelName: "" }),
  tts: ttsSchema.optional().default({ apiKey: "" }),
  rateLimit: rateLimitSchema.optional().default({ dailyLimit: 30 }),
});
export type Services = z.infer<typeof servicesSchema>;

// ─── Capabilities ────────────────────────────────────────
export const CAPABILITY_KEYS = ["signup", "userProfile", "social", "email"] as const;
export type CapabilityKey = (typeof CAPABILITY_KEYS)[number];

export const DEFAULT_CAPABILITIES: Record<CapabilityKey, boolean> = {
  signup: true,
  userProfile: true,
  social: true,
  email: true,
};

// ─── Services Defaults (canonical source - keep in sync with schema @default) ──
export const DEFAULT_SERVICES: Services = {
  llm: {
    apiKey: "",
    apiUrl: "https://api.deepseek.com/chat/completions",
    modelName: "deepseek-v4-flash",
  },
  tts: { apiKey: "" },
  rateLimit: { dailyLimit: 30 },
};

// ─── Safe parser with graceful fallback ──────────────────
export function safeParseServices(raw: unknown): Services {
  const result = servicesSchema.safeParse(raw);
  if (result.success) return result.data;
  return DEFAULT_SERVICES;
}
