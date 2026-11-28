import { Prisma, type PrismaClient } from "@generated/ai/client";
import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";

export interface ActivityInput {
  userId: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ActivityLogger {
  logActivity(input: ActivityInput): Promise<void>;
}

export function createActivityService(options: {
  getPrisma: () => PrismaClient;
  logger: Logger;
}): ActivityLogger {
  return {
    async logActivity(input) {
      try {
        await options.getPrisma().activityLog.create({
          data: {
            userId: input.userId,
            action: input.action,
            entityType: input.entityType ?? null,
            entityId: input.entityId ?? null,
            metadata: (input.metadata ?? undefined) as
              Prisma.InputJsonValue | undefined,
          },
        });
      } catch (error) {
        options.logger.warn("Failed to log activity", {
          error: errorMessage(error),
        });
      }
    },
  };
}
