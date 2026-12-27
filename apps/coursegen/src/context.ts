import { resolve } from "node:path";
import { createDeepSeekLlmFromEnv, DeepSeekLlm } from "./infra/deepseek";
import { createFluxImagesFromEnv, FluxImages } from "./infra/flux";
import { JsonlRunLogger } from "./infra/run-logger";
import { createWorkspace, CourseWorkspace } from "./infra/workspace";
import type { RunLogger } from "./infra/ports";

export { version as APP_VERSION } from "../package.json";

function resolveWorkspaceDir(flag?: string): string {
  if (flag) return resolve(flag);
  if (process.env.COURSEGEN_WORKSPACE)
    return resolve(process.env.COURSEGEN_WORKSPACE);
  return resolve(import.meta.dir, "../../..");
}

export function requireLlm(): DeepSeekLlm {
  return createDeepSeekLlmFromEnv();
}

export function requireImages(): FluxImages {
  return createFluxImagesFromEnv();
}

export function workspaceFrom(flag?: string): CourseWorkspace {
  return createWorkspace(resolveWorkspaceDir(flag));
}

export function createRunLogger(
  workspaceDir: string,
  namespace: string,
  slug: string,
): RunLogger {
  return new JsonlRunLogger(resolve(workspaceDir, "logs"), namespace, slug);
}

export function printLlmCost(label: string, llm: DeepSeekLlm): void {
  const r = llm.costReport();
  console.log(`\n${label}:`);
  console.log(
    `  Tokens: ${r.promptTokens.toLocaleString()} prompt + ${r.completionTokens.toLocaleString()} completion`,
  );
  console.log(`  Cost: ¥${r.costCNY.toFixed(4)}`);
}

export function printImageCost(label: string, images: FluxImages): void {
  const r = images.costReport();
  console.log(`\n${label}:`);
  console.log(`  Images generated: ${r.images}`);
  console.log(`  Cost: $${r.costUSD.toFixed(4)}`);
}
