import OpenAI from "openai";
import type { ModelCandidate } from "./types";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

const orClient = OPENROUTER_API_KEY
  ? new OpenAI({
      apiKey: OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": "https://github.com/learn-languages",
        "X-Title": "course-model-bakeoff",
      },
      maxRetries: 4,
      timeout: 120_000,
    })
  : null;

const dsClient = DEEPSEEK_API_KEY
  ? new OpenAI({
      apiKey: DEEPSEEK_API_KEY,
      baseURL: "https://api.deepseek.com",
      maxRetries: 4,
      timeout: 120_000,
    })
  : null;

export async function callCandidate(
  candidate: ModelCandidate,
  prompt: string
): Promise<{ content: string; latencyMs: number }> {
  const t0 = Date.now();
  const messages = [
    {
      role: "system" as const,
      content: "You are a careful linguistics expert. Answer in the target language as asked.",
    },
    { role: "user" as const, content: prompt },
  ];

  if (candidate.provider === "deepseek-direct") {
    if (!dsClient) throw new Error("DEEPSEEK_API_KEY not set for baseline");
    const c = await dsClient.chat.completions.create({
      model: candidate.id,
      messages,
      temperature: 0,
    });
    return { content: c.choices[0]?.message?.content ?? "", latencyMs: Date.now() - t0 };
  }

  if (!orClient) throw new Error("OPENROUTER_API_KEY not set");
  const c = await orClient.chat.completions.create({
    model: candidate.id,
    messages,
    temperature: 0,
  });
  return { content: c.choices[0]?.message?.content ?? "", latencyMs: Date.now() - t0 };
}

const FAMOUS_RECENT =
  /^(qwen\/qwen3|qwen\/qwen2\.5|openai\/gpt-oss|google\/gemma-[34]|meta-llama\/llama-(3\.3|4)|mistral\/mistral|nvidia\/nemotron|zhipuai\/glm|deepseek\/deepseek)/i;
const TOO_SMALL = /:free.*(\b1b\b|\b1\.5b\b|\b3b\b|nano|tiny|small|vl\b|vision|guard|shield)/i;

const PAID_CANDIDATES: ModelCandidate[] = [
  { id: "deepseek/deepseek-v4-flash", label: "DeepSeek V4 Flash", provider: "openrouter" },
  { id: "deepseek/deepseek-v4-pro", label: "DeepSeek V4 Pro", provider: "openrouter" },
  { id: "z-ai/glm-5.2", label: "GLM 5.2", provider: "openrouter" },
  {
    id: "qwen/qwen3-235b-a22b-thinking-2507",
    label: "Qwen3 235B (thinking)",
    provider: "openrouter",
  },
  { id: "qwen/qwen3-max", label: "Qwen3 Max", provider: "openrouter" },
  { id: "qwen/qwen3-next-80b-a3b-instruct", label: "Qwen3 Next 80B", provider: "openrouter" },
  { id: "moonshotai/kimi-k2.6", label: "Kimi K2.6", provider: "openrouter" },
  { id: "xiaomi/mimo-v2.5", label: "MiMo V2.5", provider: "openrouter" },
  { id: "minimax/minimax-m3", label: "MiniMax M3", provider: "openrouter" },
  { id: "stepfun/step-3.7-flash", label: "Step 3.7 Flash", provider: "openrouter" },
  { id: "tencent/hy3", label: "Tencent Hy3", provider: "openrouter" },
  { id: "google/gemini-3.1-pro-preview", label: "Gemini 3.1 Pro", provider: "openrouter" },
];

export async function listCandidates(opts: { free?: boolean } = {}): Promise<ModelCandidate[]> {
  if (!opts.free) return PAID_CANDIDATES;
  if (!orClient) throw new Error("OPENROUTER_API_KEY not set");
  const res = await fetch("https://openrouter.ai/api/v1/models");
  const data = (await res.json()) as {
    data: Array<{ id: string; pricing?: { prompt: string; completion: string }; created?: number }>;
  };
  const cutoff = Date.now() / 1000 - 60 * 60 * 24 * 540;
  const free = data.data.filter((m) => m.pricing?.prompt === "0" && (m.created ?? 0) >= cutoff);
  return free
    .filter((m) => FAMOUS_RECENT.test(m.id) && !TOO_SMALL.test(m.id))
    .map((m) => ({ id: m.id, label: m.id, provider: "openrouter" as const }))
    .filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
}
