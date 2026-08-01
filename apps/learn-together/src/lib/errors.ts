/**
 * Base class for "expected" errors — failures that are part of normal domain
 * flow (bad input, lookup miss, auth, forbidden) and whose `message` is safe
 * to surface to the client.
 *
 * `withActionErrorHandling` recognizes any subclass: it returns the error's
 * message directly instead of logging+masking. Unexpected errors (bugs, infra
 * failures) should NOT extend this — they get logged and replaced with a
 * generic message so internal details don't leak.
 *
 * Mirrors learn-languages src/lib/errors.ts so the action→service→repository
 * discipline and withActionErrorHandling HOF read identically across repos.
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
