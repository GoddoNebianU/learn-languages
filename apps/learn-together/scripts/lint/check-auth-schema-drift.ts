// 拆库后 auth 镜像在 prisma/identity.prisma，比对的身份库是共享库 lernu。
import { runDriftCheck } from "@lernu/auth-tooling/check-drift";

await runDriftCheck({
  mode: "consumer",
  databaseUrl: process.env.IDENTITY_DATABASE_URL ?? process.env.DATABASE_URL,
  schemaFile: "prisma/identity.prisma",
});
