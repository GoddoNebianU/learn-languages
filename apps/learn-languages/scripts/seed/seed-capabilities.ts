/**
 * Seed script for SystemConfig table.
 *
 * Usage:
 *   DATABASE_URL=xxx npx tsx scripts/seed-capabilities.ts
 *
 * Defaults are imported from src/lib/services-schema.ts,
 * keeping the canonical source of truth in one place.
 */

import { PrismaClient } from "../../generated/prisma/client";
import type { InputJsonValue } from "@prisma/client/runtime/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DEFAULT_CAPABILITIES, DEFAULT_SERVICES } from "../../src/lib/services-schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.systemConfig.upsert({
    where: { id: 1 },
    update: { ...DEFAULT_CAPABILITIES, services: DEFAULT_SERVICES as unknown as InputJsonValue },
    create: {
      id: 1,
      ...DEFAULT_CAPABILITIES,
      services: DEFAULT_SERVICES as unknown as InputJsonValue,
    },
  });
  console.log("SystemConfig seeded:", {
    capabilities: DEFAULT_CAPABILITIES,
    services: DEFAULT_SERVICES,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
