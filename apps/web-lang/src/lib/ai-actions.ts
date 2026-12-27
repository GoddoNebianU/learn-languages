import { callAction } from "@/lib/api";

async function generate(action: "genIPA" | "genLanguage", text: string) {
  try {
    const { data } = await callAction<unknown>(action, { text });
    return typeof data === "string" ? data : "";
  } catch {
    return "";
  }
}
export const genIPA = (text: string) => generate("genIPA", text);
export const genLanguage = (text: string) => generate("genLanguage", text);
