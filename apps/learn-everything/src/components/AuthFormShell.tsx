"use client";

/**
 * Re-export from `@lernu/shared-business`. The shared version is byte-identical
 * to the previous local definition (the only delta was a `w-full` class, which
 * the shared version adopts — harmless when the parent already constrains
 * width).
 *
 * Kept as a re-export rather than deleting the file so the many existing
 * `import { AuthFormShell } from "@/components/AuthFormShell"` sites in the
 * (auth) route group keep working unchanged.
 */
export { AuthFormShell } from "@lernu/shared-business/auth-form-shell";
export type { AuthFormShellProps } from "@lernu/shared-business/auth-form-shell";
