import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { ServiceOutputLookUp } from "../../contracts";
import { LookUpError, errorMessageWithFallback } from "../../errors";
import type { LlmClient } from "../llm";
import { generateEntries } from "./entries";
import { preprocessInput } from "./preprocess";

export interface DictionaryOrchestrator {
  executeDictionaryLookup(
    text: string,
    queryLang: string,
    definitionLang: string,
    context?: string,
  ): Promise<ServiceOutputLookUp>;
}

export function createDictionaryOrchestrator(options: {
  llm: LlmClient;
  logger: Logger;
}): DictionaryOrchestrator {
  const { llm, logger } = options;

  return {
    async executeDictionaryLookup(text, queryLang, definitionLang, context) {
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

        const entriesResult = await generateEntries(
          { llm, logger },
          standardForm,
          queryLang,
          definitionLang,
          preprocessed.inputType,
          context,
        );

        logger.debug("[Stage 2] Entries complete", { entriesResult });

        return {
          standardForm,
          entries: entriesResult.entries,
          inflectionNote: preprocessed.inflectionNote,
        };
      } catch (error) {
        logger.error("Dictionary lookup failed", {
          error: errorMessage(error),
        });
        throw new LookUpError(errorMessageWithFallback(error, "未知错误"));
      }
    },
  };
}
