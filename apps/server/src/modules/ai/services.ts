import type { Logger } from "@/lib/logger";
import type {
  ServiceOutputLookUp,
  TSharedTranslationResult,
  TtsOutput,
} from "./contracts";
import type { AiCache } from "./cache/service";
import { createAiCache } from "./cache/service";
import { createAiCacheRepository } from "./cache/repository";
import type { RateLimitService } from "./rate-limit/service";
import { createRateLimitService } from "./rate-limit/service";
import { createRateLimitRepository } from "./rate-limit/repository";
import type { ActivityLogger } from "./activity/service";
import { createActivityService } from "./activity/service";
import { getDb } from "@/db";
import { createAiGateway, type AiGateway } from "./gateway";
import { createLlmClient } from "./orchestrators/llm";
import { createTranslatorOrchestrator } from "./orchestrators/translator/orchestrator";
import { createDictionaryOrchestrator } from "./orchestrators/dictionary/orchestrator";
import { createExplainOrchestrator } from "./orchestrators/explain/orchestrator";
import { createTtsExecutor } from "./orchestrators/tts";
import type { TtsVoice } from "./orchestrators/tts-types";
import type { ServerEnv } from "@/env";

interface TranslateTextInput {
  sourceText: string;
  sourceLanguage?: string;
  targetLanguage: string;
  needIpa: boolean;
}

interface DictionaryInput {
  text: string;
  queryLang: string;
  definitionLang: string;
  context?: string;
}

export interface AiServices {
  translateText(input: TranslateTextInput): Promise<TSharedTranslationResult>;
  genDictionary(input: DictionaryInput): Promise<ServiceOutputLookUp>;
  genIPA(input: { text: string }): Promise<string>;
  genLanguage(input: { text: string }): Promise<string>;
  ttsExecutor(text: string, voice?: TtsVoice): Promise<TtsOutput>;
  streamExplainText(
    text: string,
    queryLang: string,
    definitionLang: string,
  ): AsyncGenerator<string>;
}

export interface AiRuntime {
  services: AiServices;
  gateway: AiGateway;
  cache: AiCache;
  rateLimit: RateLimitService;
  activity: ActivityLogger;
}

export interface AiRuntimeOptions {
  env: ServerEnv;
  logger: Logger;
}

export function createAiRuntime(options: AiRuntimeOptions): AiRuntime {
  const { env, logger } = options;
  const getPrisma = () => getDb(env.DATABASE_URL);

  const llm = createLlmClient({
    config: {
      apiKey: env.LLM_API_KEY,
      apiUrl: env.LLM_API_URL,
      modelName: env.LLM_MODEL_NAME,
      maxTokens: env.LLM_MAX_TOKENS,
    },
    logger,
  });
  const cache = createAiCache({
    repository: createAiCacheRepository(getPrisma),
    logger,
  });
  const rateLimit = createRateLimitService({
    repository: createRateLimitRepository(getPrisma),
    dailyLimit: env.RATE_LIMIT_DAILY_LIMIT,
  });
  const activity = createActivityService({ getPrisma, logger });

  const translator = createTranslatorOrchestrator({ llm, logger });
  const dictionary = createDictionaryOrchestrator({ llm, logger });
  const explain = createExplainOrchestrator({ llm });
  const tts = createTtsExecutor(env.TTS_API_KEY);

  const services: AiServices = {
    async translateText(input) {
      logger.info("Translating text", {
        sourceTextLength: input.sourceText.length,
        targetLanguage: input.targetLanguage,
        sourceLanguage: input.sourceLanguage,
        needIpa: input.needIpa,
      });

      const response = await translator.executeTranslation(
        input.sourceText,
        input.targetLanguage,
        input.needIpa,
        input.sourceLanguage,
      );

      logger.info("Translation completed", {
        sourceLanguage: response.sourceLanguage,
        targetLanguage: response.targetLanguage,
      });

      return {
        sourceText: response.sourceText,
        translatedText: response.translatedText,
        sourceLanguage: response.sourceLanguage,
        targetLanguage: response.targetLanguage,
        sourceIpa: response.sourceIpa || "",
        targetIpa: response.targetIpa || "",
      };
    },

    genDictionary(input) {
      return dictionary.executeDictionaryLookup(
        input.text,
        input.queryLang,
        input.definitionLang,
        input.context,
      );
    },

    async genIPA(input) {
      logger.debug("Generating IPA", { textLength: input.text.length });
      const raw = await llm.getAnswer(
        `
<text>${input.text}</text>

请生成以上文本的严式国际音标
然后直接发给我
不要附带任何说明
不要擅自增减符号
不许用"/"或者"[]"包裹
            `.trim(),
      );
      return "[" + raw.replaceAll("[", "").replaceAll("]", "") + "]";
    },

    async genLanguage(input) {
      logger.debug("Detecting language", { textLength: input.text.length });
      const language = await llm.getAnswer([
        {
          role: "system",
          content: `
你是一个语言检测工具。请识别文本的语言并返回语言名称。

返回语言的标准英文名称，例如：
- 中文: Chinese
- 英语: English
- 日语: Japanese
- 韩语: Korean
- 法语: French
- 德语: German
- 意大利语: Italian
- 葡萄牙语: Portuguese
- 西班牙语: Spanish
- 俄语: Russian
- 阿拉伯语: Arabic
- 印地语: Hindi
- 泰语: Thai
- 越南语: Vietnamese
- 等等...

如果无法识别语言，返回 "Unknown"

规则：
1. 只返回语言的标准英文名称
2. 首字母大写，其余小写
3. 不要附带任何说明
4. 不要擅自增减符号
            `.trim(),
        },
        { role: "user", content: `<text>${input.text}</text>` },
      ]);
      return language.trim();
    },

    ttsExecutor: tts,

    streamExplainText(text, queryLang, definitionLang) {
      return explain.streamExplainText(text, queryLang, definitionLang);
    },
  };

  const gateway = createAiGateway({ cache, rateLimit, activity, logger });
  return { services, gateway, cache, rateLimit, activity };
}
