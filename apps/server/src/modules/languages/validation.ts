import z from "zod";

/** visibility 枚举——所有 DTO 和 API 路由统一顺序。 */
export const visibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

/** 正整数 ID。 */
export const positiveId = z.number().int().positive();

/** 分页输入 schema——limit + offset。 */
export const paginationSchema = z.object({
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
});
