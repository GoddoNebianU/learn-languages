const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-v4-flash";
const MAX_RETRIES = 3;
const TIMEOUT_NO_THINK = 60_000;
const TIMEOUT_THINK = 180_000;
const RETRY_BASE_DELAY_MS = 1_000;

if (!DEEPSEEK_API_KEY) {
  throw new Error("DEEPSEEK_API_KEY env var is required");
}

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export async function callDeepSeek(
  messages: ChatMessage[],
  options: { jsonMode?: boolean; temperature?: number; thinking?: boolean } = {},
): Promise<string> {
  const thinking = options.thinking ?? false;
  const body: Record<string, unknown> = {
    model: MODEL,
    messages,
    temperature: options.temperature ?? 0.3,
    thinking: { type: thinking ? "enabled" : "disabled" },
  };

  if (options.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const timeoutMs = thinking ? TIMEOUT_THINK : TIMEOUT_NO_THINK;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(DEEPSEEK_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
            console.log(`  [deepseek] rate limited, retry ${attempt + 1} in ${delay}ms`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`DeepSeek API ${response.status}: ${text}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("Empty API response");
      return content.trim();
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * RETRY_BASE_DELAY_MS;
        console.log(`  [deepseek] error, retry ${attempt + 1} in ${delay}ms: ${error instanceof Error ? error.message : error}`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error("Max retries exceeded");
}

export function stripMarkdownJson(content: string): string {
  const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  return match ? match[1].trim() : content;
}
