import { executeDictionaryLookup } from "@/lib/ai/dictionary/orchestrator";
import type { ServiceOutputLookUp } from "./dictionary-service-dto";

export interface ServiceDictionaryLookupParams {
  text: string;
  queryLang: string;
  definitionLang: string;
  options?: {
    context?: string;
    forceRefresh?: boolean;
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
