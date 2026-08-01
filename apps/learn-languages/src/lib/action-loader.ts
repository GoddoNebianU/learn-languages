import type { ActionResult } from "@/lib/action-result";
import { errorMessage } from "@/lib/errors";

/**
 * Load data from a server action result promise and feed `onData` on success.
 *
 * Replaces the `.then(res => { if (res.success && res.data) fn(res.data) }).catch(() => {})`
 * pattern that silently swallowed background-load errors across client
 * components. Errors are always logged to the console (the server-side
 * Winston logger is not available in client bundles); pass `opts.onError`
 * to also surface user-visible feedback (e.g. `toast.error(t("loadFailed"))`).
 *
 * Unsuccessful results (`success: false` or no `data`) are NOT treated as
 * errors — they are normal domain outcomes (auth gate, validation, etc.)
 * handled by the caller elsewhere. Only thrown/rejected promises hit the
 * error path here.
 */
export async function safeActionLoad<T>(
  promise: Promise<ActionResult<T>>,
  onData: (data: T) => void,
  opts?: { onError?: (error: unknown) => void }
): Promise<void> {
  try {
    const res = await promise;
    if (res.success && res.data !== undefined) onData(res.data);
  } catch (e) {
    console.warn(`[action-loader] background load failed: ${errorMessage(e)}`);
    opts?.onError?.(e);
  }
}
