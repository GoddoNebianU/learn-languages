/**
 * 「预期」错误的基类——属于正常领域流程的失败（错误输入、查询未命中、限流、认证），
 * 其 `message` 可以安全地透出给客户端。
 *
 * `withActionErrorHandling` 识别任何子类：它直接返回错误的 message，而不是记录 +
 * 掩盖。意外错误（bug、基础设施故障）不应继承本类——它们会被记录并替换为通用消息，
 * 以免内部细节泄露。
 */
export class ExpectedError extends Error {
  constructor(message: string, options?: { cause?: Error }) {
    super(message, options);
    this.name = "ExpectedError";
  }
}

export class ValidateError extends ExpectedError {
  statusCode = 400;
  constructor(message: string, options?: { cause?: Error }) {
    super(message, options);
    this.name = "ValidateError";
  }
}

export class LookUpError extends ExpectedError {
  statusCode = 500;
  constructor(message: string, options?: { cause?: Error }) {
    super(message, options);
    this.name = "LookUpError";
  }
}

export function errorMessage(e: unknown, fallback = "Unknown error"): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return fallback;
}
