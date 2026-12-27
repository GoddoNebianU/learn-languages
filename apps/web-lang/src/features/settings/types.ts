import { z } from "zod";

export const usageSchema = z.object({
  used: z.number(),
  limit: z.number(),
  remaining: z.number(),
});

const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  keyPrefix: z.string(),
  lastUsedAt: z.string().nullish(),
  expiresAt: z.string().nullish(),
  createdAt: z.string(),
  revokedAt: z.string().nullish(),
});

export const apiKeyListSchema = z.array(apiKeySchema);

export const createdApiKeySchema = z.object({
  id: z.string(),
  plaintext: z.string(),
  keyPrefix: z.string(),
  name: z.string(),
  createdAt: z.string(),
});

export type ApiKey = z.infer<typeof apiKeySchema>;
