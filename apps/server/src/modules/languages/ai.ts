import { z } from "zod";
import { getRequestContext } from "../auth/request-context";
import {
  AIGatewayError,
  getOperationSchema,
  type AiOperation,
} from "../ai/contracts";
import type { AiServices } from "../ai/services";
import { AppError } from "@/lib/errors";
import { validate } from "./validate";
import { requireActionUser } from "./action-result";

function getLanguagesAi() {
  const ai = getRequestContext()?.ai;
  if (!ai)
    throw new AppError("SERVICE_UNAVAILABLE", "AI services are not configured");
  return ai;
}

function operation<T extends Record<string, string | boolean | undefined>>(
  name: Exclude<AiOperation, "explain">,
  schema: z.ZodType<T>,
  execute: (services: AiServices, input: T) => Promise<unknown>,
) {
  return async (body: unknown) => {
    const userId = requireActionUser();
    const input = validate(body, schema);
    const { gateway, services } = getLanguagesAi();
    const { forceRefresh, ...values } = input;
    const params = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    );
    try {
      const data = await gateway.runAiOperation(
        name,
        params,
        forceRefresh === true,
        userId,
        () => execute(services, input),
        getOperationSchema(name),
      );
      return { success: true, message: "OK", data };
    } catch (error) {
      if (error instanceof AIGatewayError)
        throw new AppError(error.code, error.message);
      throw new AppError("UPSTREAM_ERROR", "AI request failed");
    }
  };
}

const text = z.string().trim().min(1);
const language = text.max(20);
const refresh = z.boolean().default(false);
const translation = z.object({
  sourceText: text.max(1000),
  sourceLanguage: language.default("auto"),
  targetLanguage: language,
  needIpa: z.boolean().default(true),
  forceRefresh: refresh,
});
const lookup = z.object({
  text,
  queryLang: text,
  definitionLang: text,
  context: z.string().max(500).optional(),
  forceRefresh: refresh,
});
const simple = z.object({ text });
const speech = simple.extend({
  forceRefresh: refresh,
  voice: z.enum(["male", "female"]).default("female"),
});

export const aiActions = {
  translateText: operation("translate", translation, (ai, input) =>
    ai.translateText(input),
  ),
  lookUpDictionary: operation("dictionary", lookup, (ai, input) =>
    ai.genDictionary(input),
  ),
  genIPA: operation("ipa", simple, (ai, input) => ai.genIPA(input)),
  genLanguage: operation("language", simple, (ai, input) =>
    ai.genLanguage(input),
  ),
  synthesizeTts: operation("tts", speech, (ai, { text, voice }) =>
    ai.ttsExecutor(text, voice),
  ),
  async getUsage() {
    const userId = requireActionUser();
    const { used, limit } =
      await getLanguagesAi().rateLimit.checkRateLimit(userId);
    return {
      success: true,
      message: "OK",
      data: { used, limit, remaining: Math.max(0, limit - used) },
    };
  },
};
