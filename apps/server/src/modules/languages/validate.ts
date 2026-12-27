import { ValidateError } from "@/lib/errors";
import z from "zod";

export const validate = <T>(dto: unknown, schema: z.ZodType<T>) => {
  const result = schema.safeParse(dto);
  if (result.success) return result.data;
  const errorMessages = result.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new ValidateError(`Validation failed: ${errorMessages}`);
};

/** visibility 枚举——所有 DTO 和 API 路由统一顺序。 */
export const visibilitySchema = z.enum(["PUBLIC", "PRIVATE"]);

/** 正整数 ID。 */
export const positiveId = z.number().int().positive();

/** 分页输入 schema——limit + offset。 */
export const paginationSchema = z.object({
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
});
