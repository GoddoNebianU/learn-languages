import { executeExplainText } from "@/lib/ai/explain/orchestrator";
import type { ServiceOutputExplain } from "./explain-service-dto";

export interface ServiceExplainTextParams {
  text: string;
  queryLang: string;
  definitionLang: string;
  options?: {
    forceRefresh?: boolean;
  };
}

export async function serviceExplainText(
  params: ServiceExplainTextParams,
): Promise<ServiceOutputExplain> {
  return executeExplainText(params.text, params.queryLang, params.definitionLang);
}
