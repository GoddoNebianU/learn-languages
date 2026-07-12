import { executeDictionaryLookup } from "@/lib/ai/dictionary/orchestrator";
import type { ShouldContinueResult } from "@/lib/ai/dictionary/orchestrator";
import type { ServiceOutputLookUp } from "./dictionary-service-dto";

export type { ShouldContinueResult };

export interface ServiceDictionaryLookupParams {
  text: string;
  queryLang: string;
  definitionLang: string;
  options?: {
    context?: string;
    shouldContinue?: (standardForm: string) => Promise<ShouldContinueResult>;
  };
}

export async function serviceDictionaryLookup(
  params: ServiceDictionaryLookupParams
): Promise<ServiceOutputLookUp> {
  return executeDictionaryLookup(
    params.text,
    params.queryLang,
    params.definitionLang,
    params.options
  );
}
