import { createPrismaClient } from "@lernu/infra-tooling/db";
import { PrismaClient } from "../../../generated/prisma/client";
import { serverEnv } from "../env";

export const prisma = createPrismaClient(PrismaClient, serverEnv.DATABASE_URL);
