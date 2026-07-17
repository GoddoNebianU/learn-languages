/**
 * Delete expired AiCache rows (updatedAt older than AI_CACHE.TTL_MS).
 * Safe to re-run anytime — only removes entries the read path already
 * treats as misses, so this purely reclaims space.
 *
 * Usage:
 *   pnpm tsx scripts/cleanup-ai-cache.ts
 *   DATABASE_URL=xxx pnpm tsx scripts/cleanup-ai-cache.ts
 */
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { AI_CACHE } from "../src/config/app";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const cutoff = new Date(Date.now() - AI_CACHE.TTL_MS);
  const result = await prisma.aiCache.deleteMany({
    where: { updatedAt: { lt: cutoff } },
  });
  console.log(`Deleted ${result.count} expired AiCache rows (updatedAt < ${cutoff.toISOString()})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
