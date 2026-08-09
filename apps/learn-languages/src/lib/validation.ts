/**
 * 共享的 Zod schema 片段。
 *
 * 消除 DTO 文件和 API 路由中 8+ 份 visibility 枚举、41+ 份 positiveId、4+ 份分页
 * schema 的副本。
 *
 * 注意：visibility 枚举顺序统一为 ["PUBLIC", "PRIVATE"]（此前部分文件用的是
 * ["PRIVATE", "PUBLIC"]）。
 */

import z from "zod";

/** visibility 枚举——所有 DTO 和 API 路由统一顺序。 */
export const visibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

/** 正整数 ID——DTO 文件中用了 41+ 次。 */
export const positiveId = z.number().int().positive();

/** 分页输入 schema——limit + offset。 */
export const paginationSchema = z.object({
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
});
