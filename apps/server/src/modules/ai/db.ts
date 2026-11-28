import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/ai/client";

let client: PrismaClient | null = null;

export function getAiPrisma(databaseUrl: string): PrismaClient {
  if (client) return client;
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  client = new PrismaClient({ adapter });
  return client;
}

export async function disconnectAiPrisma(): Promise<void> {
  if (!client) return;
  const current = client;
  client = null;
  await current.$disconnect();
}
