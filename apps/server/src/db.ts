import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/client";

let prisma: PrismaClient | null = null;

export function getDb(url?: string): PrismaClient {
  if (!prisma) {
    if (!url) throw new Error("Database is not configured");
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
  }
  return prisma;
}

export function setDbForTests(client: PrismaClient | null) {
  prisma = client;
}

export async function disconnectDb() {
  const client = prisma;
  prisma = null;
  await client?.$disconnect();
}
