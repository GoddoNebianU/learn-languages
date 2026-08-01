import { getCached, setCached, normalizeText } from "@/modules/ai-cache/ai-cache-service";
import { serviceOutputLookUpSchema } from "@/modules/dictionary/dictionary-service-dto";
import type { ServiceOutputLookUp } from "@/modules/dictionary/dictionary-service-dto";
import { preprocessInput } from "./stage1-preprocess";
import { generateEntries } from "./stage4-entriesGeneration";
import { LookUpError, errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("dictionary-orchestrator");

export async function executeDictionaryLookup(
  text: string,
  queryLang: string,
  definitionLang: string,
  options?: {
    context?: string;
    forceRefresh?: boolean;
  }
): Promise<ServiceOutputLookUp> {
  try {
    log.debug("[Stage 1] Preprocessing input");
    const preprocessed = await preprocessInput(text, queryLang);

    if (!preprocessed.isValid) {
      log.debug("[Stage 1] Invalid input", { reason: preprocessed.reason });
      throw new LookUpError(preprocessed.reason || "无效输入");
    }

    log.debug("[Stage 1] Preprocess complete", { preprocessed });

    const { standardForm } = preprocessed;

    // Dual-key cache: reuse entries if the lemma was seen before under any inflection.
    const lemmaParams = {
      text: normalizeText(standardForm),
      queryLang,
      definitionLang,
    };

    if (!options?.forceRefresh) {
      const lemmaCached = await getCached<ServiceOutputLookUp>(
        "dictionary",
        lemmaParams,
        serviceOutputLookUpSchema
      );
      if (lemmaCached?.entries?.length) {
        log.info("[Cache] Lemma cache hit, skipping entry generation", { standardForm });
        return {
          standardForm,
          entries: lemmaCached.entries,
          inflectionNote: preprocessed.inflectionNote,
        };
      }
    }

    log.debug("[Stage 2] Generating entries");
    const entriesResult = await generateEntries(
      standardForm,
      queryLang,
      definitionLang,
      preprocessed.inputType,
      options?.context
    );

    log.debug("[Stage 2] Entries complete", { entriesResult });

    const finalResult: ServiceOutputLookUp = {
      standardForm,
      entries: entriesResult.entries,
      inflectionNote: preprocessed.inflectionNote,
    };

    // Write lemma cache alias (without inflectionNote — lemma-specific).
    await setCached("dictionary", lemmaParams, {
      standardForm,
      entries: entriesResult.entries,
    });

    log.info("Dictionary lookup completed successfully");
    return finalResult;
  } catch (error) {
    log.error("Dictionary lookup failed", {
      error: errorMessage(error),
    });
    throw new LookUpError(errorMessage(error, "未知错误"));
  }
}
