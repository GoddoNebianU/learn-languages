import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/auth/client";
import type { ServerEnv } from "@/env";

let client: PrismaClient | null = null;

/** 懒加载 auth schema 的 Prisma client（单进程单例）。 */
export function getAuthPrisma(env: ServerEnv): PrismaClient {
  if (!client) {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    });
  }
  return client;
}

export async function disconnectAuthPrisma(): Promise<void> {
  if (!client) return;
  await client.$disconnect();
  client = null;
}
