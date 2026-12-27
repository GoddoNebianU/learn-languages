/**
 * OpenRouter 图像生成 adapter(FLUX)—— ImagePort 的实现。
 * 负责重试、超时和成本追踪;构造时读取 env,无 import 期副作用。
 */
import { z } from "zod";
import type { ImageGenOptions, ImagePort } from "./ports";

export interface FluxOptions {
  apiKey: string;
  model?: string;
}

const OPENROUTER_IMAGE_URL = "https://openrouter.ai/api/v1/images";
const DEFAULT_MODEL = "black-forest-labs/flux.2-klein-4b";
const DEFAULT_SIZE = "512x512";
const MAX_RETRIES = 3;
const TIMEOUT_MS = 120_000;
const RETRY_BASE_DELAY_MS = 2_000;

const imageResponse = z.object({
  data: z.array(z.object({ b64_json: z.string().min(1) })).min(1),
  usage: z.object({ cost: z.number().optional() }).optional(),
});

export class FluxImages implements ImagePort {
  private readonly apiKey: string;
  private readonly model: string;
  private imageCount = 0;
  private costUSD = 0;

  constructor(options: FluxOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_MODEL;
  }

  async generate(
    prompt: string,
    options: ImageGenOptions = {},
  ): Promise<{ b64: string }> {
    const body: Record<string, unknown> = {
      model: this.model,
      prompt,
      size: options.size ?? DEFAULT_SIZE,
      output_format: "png",
      n: 1,
      ...(options.seed !== undefined ? { seed: options.seed } : {}),
    };

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await fetch(OPENROUTER_IMAGE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
            "X-OpenRouter-Title": "course-generator",
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (
          (response.status === 429 || response.status === 503) &&
          attempt < MAX_RETRIES
        ) {
          await this.backoff(attempt, `rate limited (${response.status})`);
          continue;
        }

        if (!response.ok) {
          throw new Error(
            `OpenRouter Image API ${response.status}: ${await response.text()}`,
          );
        }

        const data = imageResponse.parse(await response.json());
        const b64 = data.data?.[0]?.b64_json;
        if (!b64)
          throw new Error("OpenRouter Image API returned no image data");

        this.costUSD += data.usage?.cost ?? 0;
        this.imageCount++;
        return { b64 };
      } catch (error) {
        if (attempt < MAX_RETRIES) {
          const msg = error instanceof Error ? error.message : String(error);
          await this.backoff(attempt, msg);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timeoutId);
      }
    }
    throw new Error("Max retries exceeded for image generation");
  }

  costReport(): { images: number; costUSD: number } {
    return { images: this.imageCount, costUSD: this.costUSD };
  }

  private async backoff(attempt: number, reason: string): Promise<void> {
    const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
    console.log(`  [image] ${reason}; retry ${attempt + 1} in ${delay}ms`);
    await new Promise((r) => setTimeout(r, delay));
  }
}

export function createFluxImagesFromEnv(): FluxImages {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey)
    throw new Error(
      "OPENROUTER_API_KEY env var is required (see .env.example)",
    );
  return new FluxImages({ apiKey });
}
