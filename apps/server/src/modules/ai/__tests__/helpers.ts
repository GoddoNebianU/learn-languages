import type { Logger } from "@/lib/logger";
import type { AiTracing } from "../observability/tracing";
import type { AiOperation } from "../contracts";

export function fakeLogger(): Logger {
  const logger: Logger = {
    debug() {},
    info() {},
    warn() {},
    error() {},
    child() {
      return logger;
    },
  };
  return logger;
}

export function fakeTracing(): AiTracing {
  return {
    startTrace: () => "trace-test",
    runInTrace: async <T>(
      _traceId: string,
      _operation: AiOperation | string,
      _userId: string,
      fn: () => Promise<T>,
    ): Promise<T> => fn(),
    captureGeneration: async () => {},
  };
}
