/**
 * OpenRouter Image Generation API client.
 *
 * SRP: communicates with the OpenRouter `/api/v1/images` endpoint only.
 * Handles retries, timeouts, and cost tracking. Generic across generation
 * pipelines — callers supply the prompt string.
 *
 * Env: OPENROUTER_API_KEY (required, throws at module load if absent).
 */
import { Agent, fetch } from "undici";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_IMAGE_URL = "https://openrouter.ai/api/v1/images";

const DEFAULT_MODEL = "black-forest-labs/flux.2-klein-4b";
const DEFAULT_SIZE = "512x512";
const DEFAULT_OUTPUT_FORMAT = "png" as const;

const MAX_RETRIES = 3;
const TIMEOUT_MS = 120_000;
const RETRY_BASE_DELAY_MS = 2_000;

const agent = new Agent({
  connections: 64,
  connectTimeout: 60_000,
  keepAliveTimeout: 30_000,
  headersTimeout: 180_000,
  bodyTimeout: 180_000,
});

if (!OPENROUTER_API_KEY) {
  throw new Error("OPENROUTER_API_KEY env var is required");
}

// ============================================
// Types
// ============================================

export type ImageOptions = {
  model?: string;
  size?: string;
  seed?: number;
};

export type ImageResult = {
  b64: string;
  costUSD: number;
};

type OpenRouterImageResponse = {
  created?: number;
  data?: Array<{ b64_json?: string }>;
  usage?: {
    cost?: number;
    completion_tokens?: number;
    prompt_tokens?: number;
    total_tokens?: number;
  };
};

// ============================================
// Cost tracking
// ============================================

let _cost = 0;
let _imageCount = 0;

export function getImageCostReport() {
  return { images: _imageCount, costUSD: _cost };
}

export function printImageCost(label: string) {
  const r = getImageCostReport();
  console.log(`\n${label}:`);
  console.log(`  Images generated: ${r.images}`);
  console.log(`  Cost: $${r.costUSD.toFixed(4)}`);
}

// ============================================
// Core API call
// ============================================

export async function generateImage(
  prompt: string,
  options: ImageOptions = {},
): Promise<ImageResult> {
  const model = options.model ?? DEFAULT_MODEL;
  const size = options.size ?? DEFAULT_SIZE;

  const body: Record<string, unknown> = {
    model,
    prompt,
    size,
    output_format: DEFAULT_OUTPUT_FORMAT,
    n: 1,
  };
  if (options.seed !== undefined) {
    body.seed = options.seed;
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(OPENROUTER_IMAGE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "X-OpenRouter-Title": "learn-languages-gen",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        dispatcher: agent,
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
          console.log(`  [image] rate limited, retry ${attempt + 1} in ${delay}ms`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`OpenRouter Image API ${response.status}: ${text}`);
      }

      const data = (await response.json()) as OpenRouterImageResponse;
      const b64 = data.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error("OpenRouter Image API returned no image data");
      }

      const cost = data.usage?.cost ?? 0;
      _cost += cost;
      _imageCount++;

      return { b64, costUSD: cost };
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
        const msg = error instanceof Error ? error.message : String(error);
        console.log(`  [image] error, retry ${attempt + 1} in ${delay}ms: ${msg}`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error("Max retries exceeded for image generation");
}
