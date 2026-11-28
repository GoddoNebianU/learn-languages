import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { ServiceOutputLookUp } from "../../contracts";
import { serviceOutputLookUpSchema } from "../../contracts";
import type { AiCache } from "../../cache/service";
import { LookUpError, errorMessageWithFallback } from "../../errors";
import type { LlmClient } from "../llm";
import { generateEntries } from "./entries";
import { preprocessInput } from "./preprocess";

export interface DictionaryOrchestrator {
  executeDictionaryLookup(
    text: string,
    queryLang: string,
    definitionLang: string,
    options?: { context?: string; forceRefresh?: boolean },
  ): Promise<ServiceOutputLookUp>;
}

export function createDictionaryOrchestrator(options: {
  cache: AiCache;
  llm: LlmClient;
  logger: Logger;
}): DictionaryOrchestrator {
  const { cache, llm, logger } = options;

  return {
    async executeDictionaryLookup(
      text,
      queryLang,
      definitionLang,
      lookupOptions,
    ) {
      try {
        logger.debug("[Stage 1] Preprocessing input");
        const preprocessed = await preprocessInput(
          { llm, logger },
          text,
          queryLang,
        );

        if (!preprocessed.isValid) {
          logger.debug("[Stage 1] Invalid input", {
            reason: preprocessed.reason,
          });
          throw new LookUpError(preprocessed.reason || "无效输入");
        }

        logger.debug("[Stage 1] Preprocess complete", { preprocessed });

        const { standardForm } = preprocessed;

        const lemmaParams = {
          text: cache.normalizeText(standardForm),
          queryLang,
          definitionLang,
        };

        if (!lookupOptions?.forceRefresh) {
          const lemmaCached = await cache.getCached<ServiceOutputLookUp>(
            "dictionary",
            lemmaParams,
            serviceOutputLookUpSchema,
          );
          if (lemmaCached?.entries?.length) {
            logger.info("[Cache] Lemma cache hit, skipping entry generation", {
              standardForm,
            });
            return {
              standardForm,
              entries: lemmaCached.entries,
              inflectionNote: preprocessed.inflectionNote,
            };
          }
        }

        logger.debug("[Stage 2] Generating entries");
        const entriesResult = await generateEntries(
          { llm, logger },
          standardForm,
          queryLang,
          definitionLang,
          preprocessed.inputType,
          lookupOptions?.context,
        );

        logger.debug("[Stage 2] Entries complete", { entriesResult });

        const finalResult: ServiceOutputLookUp = {
          standardForm,
          entries: entriesResult.entries,
          inflectionNote: preprocessed.inflectionNote,
        };

        await cache.setCached("dictionary", lemmaParams, {
          standardForm,
          entries: entriesResult.entries,
        });

        logger.info("Dictionary lookup completed successfully");
        return finalResult;
      } catch (error) {
        logger.error("Dictionary lookup failed", {
          error: errorMessage(error),
        });
        throw new LookUpError(errorMessageWithFallback(error, "未知错误"));
      }
    },
  };
}
