export const AUTH_ERROR_CODE = "UNAUTHORIZED" as const;

function isUnauthorizedMessage(message: string | undefined | null): boolean {
  if (!message) return false;
  return message === "Unauthorized" || message.startsWith("Unauthorized");
}

export function isAuthError(error: unknown): boolean {
  if (error instanceof Error) {
    if (isUnauthorizedMessage(error.message)) return true;
    if ((error as { code?: string }).code === AUTH_ERROR_CODE) return true;
  }
  return false;
}
