/** 从任意捕获值提取可展示的错误消息，永不抛错。 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
