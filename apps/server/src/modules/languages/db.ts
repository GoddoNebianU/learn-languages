import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/languages/client";

let client: PrismaClient | null = null;
let configuredUrl: string | null = null;

/** 在 router 创建时注入 languages 数据库连接串。 */
export function configureLanguagesDb(databaseUrl: string): void {
  configuredUrl = databaseUrl;
}

function resolveUrl(): string {
  const url = configuredUrl ?? Bun.env.DATABASE_URL;
  if (!url) {
    throw new Error("Languages database URL is not configured");
  }
  configuredUrl = url;
  return url;
}

/** 懒加载 languages schema 的 Prisma client（单进程单例）。 */
export function getLanguagesPrisma(databaseUrl: string): PrismaClient {
  configuredUrl = databaseUrl;
  if (!client) {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }),
    });
  }
  return client;
}

/** 获取已配置的 client；未显式配置时回退到 `DATABASE_URL`。 */
export function getLanguagesDb(): PrismaClient {
  if (client) return client;
  return getLanguagesPrisma(resolveUrl());
}

/** 测试替身注入点；传 `null` 清除。 */
export function setLanguagesPrismaForTests(next: PrismaClient | null): void {
  client = next;
}

/**
 * 让 repository 保持 `prisma.deck.findMany(...)` 写法。
 * 每次惰性解析真实 client，并把方法绑定到它，避免 `this` 丢失。
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const db = getLanguagesDb();
    const value = Reflect.get(db as object, property, db);
    return typeof value === "function" ? value.bind(db) : value;
  },
});

export async function disconnectLanguagesPrisma(): Promise<void> {
  if (!client) return;
  await client.$disconnect();
  client = null;
}
