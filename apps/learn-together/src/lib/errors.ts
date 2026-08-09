/**
 * "预期"错误的基类 —— 属于正常领域流程的失败（坏输入、查不到、auth、
 * 禁止），其 `message` 可安全透出给客户端。
 *
 * `withActionErrorHandling` 识别任何子类：它直接返回该错误的消息，而非记录+
 * 遮蔽。非预期错误（bug、基础设施故障）不应继承它 —— 它们会被记录并替换成
 * 通用消息，使内部细节不泄漏。
 *
 * 镜像 learn-languages src/lib/errors.ts，使 action→service→repository 纪律
 * 与 withActionErrorHandling HOF 在两个仓库读起来完全一致。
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
