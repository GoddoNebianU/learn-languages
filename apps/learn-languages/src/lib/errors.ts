export class ValidateError extends Error {
  statusCode = 400;
  constructor(message: string, options?: { cause?: Error }) {
    super(message, options);
    this.name = "ValidateError";
  }
}

export class LookUpError extends Error {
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
