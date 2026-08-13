/**
 * 服务端 userId 解析占位。learn-ai 是内部服务：认证由调用方（learn-languages）
 * 完成，userId 经请求体传入，配合 AI_SERVICE_SECRET 双重校验。
 * 保留与 learn-languages 相同的导出名，使迁移代码零改动。
 */
export async function getCurrentUserId(): Promise<string | null> {
  throw new Error(
    "getCurrentUserId() is not usable inside learn-ai — userId must come from the request body",
  );
}
