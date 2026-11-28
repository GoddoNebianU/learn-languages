import type { ZodType } from "zod";

export function parseAIGeneratedJSON<T>(
  aiResponse: string,
  schema?: ZodType<T>,
): T {
  const jsonMatch = aiResponse.match(/```(?:json|JSON)?\s*([\s\S]*?)\s*```/i);

  let parsed: unknown;

  if (jsonMatch && jsonMatch[1]) {
    try {
      parsed = JSON.parse(jsonMatch[1].trim());
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to parse JSON: ${error.message}`);
      }
      if (typeof error === "string") {
        throw new Error(`Failed to parse JSON: ${error}`);
      }
      throw new Error("Failed to parse JSON: Unknown error");
    }
  } else {
    try {
      parsed = JSON.parse(aiResponse.trim());
    } catch {
      throw new Error("No valid JSON found in the response");
    }
  }

  if (schema) {
    return schema.parse(parsed);
  }
  return parsed as T;
}
