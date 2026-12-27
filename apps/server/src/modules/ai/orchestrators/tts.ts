import { setTimeout as sleep } from "node:timers/promises";
import type { FetchLike } from "../fetch";
import {
  extractAudioUri,
  omnivoiceTaskSchema,
  type TtsVoice,
} from "./tts-types";

const api = "https://api.inference.sh";
const completed = 10,
  failed = 11,
  cancelled = 12;

export function createTtsExecutor(apiKey: string, request: FetchLike = fetch) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-API-Version": "2",
  };
  return async (text: string, voice: TtsVoice = "female") => {
    const signal = AbortSignal.timeout(90000);
    async function task(path: string, body?: string) {
      const response = await request(api + path, {
        method: body ? "POST" : "GET",
        headers,
        body,
        signal,
      });
      if (!response.ok) throw new Error(`OmniVoice HTTP ${response.status}`);
      return omnivoiceTaskSchema.parse(await response.json());
    }
    let current = await task(
      "/run",
      JSON.stringify({
        app: "infsh/omnivoice",
        input: {
          text,
          mode: "voice_design",
          instruct: `${voice}, young adult`,
        },
      }),
    );
    const id = current.id;
    while (current.status !== completed) {
      if (current.status === failed || current.status === cancelled || !id)
        throw new Error("OmniVoice task failed");
      await sleep(1500, undefined, { signal });
      current = await task("/tasks/" + encodeURIComponent(id));
    }
    const uri = extractAudioUri(current.output);
    if (!uri || !uri.startsWith("https://"))
      throw new Error("Invalid OmniVoice audio URL");
    const response = await request(uri, { signal });
    if (!response.ok) throw new Error(`Audio download HTTP ${response.status}`);
    return {
      audio: Buffer.from(await response.arrayBuffer()).toString("base64"),
      contentType: response.headers.get("content-type") ?? "audio/wav",
    };
  };
}
