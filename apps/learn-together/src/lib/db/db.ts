import { createPrismaClient } from "@lernu/infra-tooling/db";
import { PrismaClient as AppPrismaClient } from "../../../generated/prisma/client";
import { PrismaClient as IdentityPrismaClient } from "../../../generated/prisma-identity/client";
import { serverEnv } from "../env";

/**
 * 2026-08 拆库：业务数据在 lernu_together，身份（auth）在共享库 lernu。
 * `prisma` = 业务 client（Room/Membership/ChatMessage/CheckIn）；
 * `identityPrisma` = auth 只读镜像 client（better-auth session 校验用）。
 */
export const prisma = createPrismaClient(AppPrismaClient, serverEnv.DATABASE_URL);
export const identityPrisma = createPrismaClient(
  IdentityPrismaClient,
  serverEnv.IDENTITY_DATABASE_URL
);
