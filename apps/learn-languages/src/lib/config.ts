import raw from "../../config.json";
import { z } from "zod";

// Single source of truth for runtime config. Values are baked into the bundle
// at build time (static JSON import) — to change config, edit config.json and
// rebuild. See config.example.json for the template.
const schema = z.object({
  database: z.object({ url: z.string() }),
  auth: z.object({
    secret: z.string().min(1),
    url: z.string().optional(),
  }),
  capabilities: z.object({
    signup: z.boolean().default(true),
    userProfile: z.boolean().default(true),
    social: z.boolean().default(true),
    email: z.boolean().default(true),
  }),
  services: z.object({
    llm: z.object({ apiKey: z.string(), apiUrl: z.string(), modelName: z.string() }),
    tts: z.object({ apiKey: z.string() }),
    rateLimit: z.object({ dailyLimit: z.number() }),
  }),
  public: z.object({
    baseUrl: z.string().default("https://lang.lernu.cc"),
    lernuOrigin: z.string().default("https://lernu.cc"),
    posthogKey: z.string().default(""),
    posthogHost: z.string().default("https://app.posthog.com"),
  }),
});

export const config = schema.parse(raw);
export type AppConfig = z.infer<typeof schema>;
