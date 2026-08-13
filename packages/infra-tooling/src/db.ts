import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma client 工厂：统一 adapter 构造 + 进程退出断开。
 *
 * 应用侧只保留 3 行：把各自生成的 PrismaClient 构造器传进来。
 * （generated client 是 per-app 的，无法进共享包，因此这里做成工厂。）
 *
 * 曾是 learn-everything / learn-languages / learn-together 逐字复制的
 * src/lib/db/db.ts，此处收拢 boilerplate。
 */

type Disconnectable = { $disconnect(): Promise<void> };

export function createPrismaClient<C extends Disconnectable>(
  ClientCtor: new (options: { adapter: PrismaPg }) => C,
  connectionString: string,
): C {
  const adapter = new PrismaPg({ connectionString });
  const client = new ClientCtor({ adapter });
  process.on("beforeExit", () => {
    void client.$disconnect();
  });
  return client;
}
