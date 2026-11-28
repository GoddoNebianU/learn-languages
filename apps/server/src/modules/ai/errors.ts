export { LookUpError } from "@/lib/errors";

export function errorMessageWithFallback(
  error: unknown,
  fallback: string,
): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}
