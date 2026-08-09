/**
 * 从未知的被抛出值中安全提取可读消息。
 *
 * 用于 catch 块——此处被抛出的值类型为 `unknown`（TS strict），
 * 而我们希望记录或对外暴露一个字符串，且不泄露内部细节。
 */
export function errorMessage(e: unknown, fallback = "Unknown error"): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return fallback;
}
