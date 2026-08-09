/**
 * 删除过期的 AiCache 行（updatedAt 早于 AI_CACHE.TTL_MS）。随时可安全重跑——只
 * 删除读取路径已视为未命中的条目，因此纯粹是回收空间。
 *
 * 用法：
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
