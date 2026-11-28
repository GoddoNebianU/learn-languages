/**
 * IPA / language detection actions.
 *
 * The server handlers return a bare string (`""` on failure), so they need the
 * raw RPC helper rather than `callAction`.
 */
import { callRawAction } from "@/lib/action-raw";

export async function genIPA(text: string): Promise<string> {
  try {
    const result = await callRawAction<unknown>("genIPA", { text });
    return typeof result === "string" ? result : "";
  } catch {
    return "";
  }
}

export async function genLanguage(text: string): Promise<string> {
  try {
    const result = await callRawAction<unknown>("genLanguage", { text });
    return typeof result === "string" ? result : "";
  } catch {
    return "";
  }
}
