import type { Logger } from "./lib/logger";

export type AppVariables = {
  requestId: string;
  logger: Logger;
  userId: string | null;
};
