"use client";

/**
 * Hook for calling server actions with automatic toast feedback and
 * auth-aware error handling.
 *
 * Replaces 8+ instances of:
 *   try {
 *     const result = await actionXxx(args);
 *     if (result.success) { toast.success(...); callback(); }
 *     else { toast.error(result.message); }
 *   } catch (error) {
 *     toast.error(error instanceof Error ? error.message : "Unknown error");
 *   }
 *
 * Usage:
 *   const { execute, isPending } = useServerAction(actionUpdateCard);
 *   execute(
 *     [{ cardId, word, ipa, meanings }],
 *     { successMessage: t("cardUpdated"), onSuccess: onUpdated, fallbackMessage: t("updateFailed") }
 *   );
 */

import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";

export function useServerAction<
  TArgs extends unknown[],
  TResult extends { success: boolean; message: string },
>(action: (...args: TArgs) => Promise<TResult>) {
  const [isPending, startTransition] = useTransition();
  const { handleResultMessage, handleError } = useAuthToast();

  const execute = useCallback(
    (
      args: TArgs,
      options: {
        onSuccess?: () => void;
        successMessage?: string;
        fallbackMessage: string;
      },
    ): void => {
      startTransition(async () => {
        try {
          const result = await action(...args);
          if (result.success) {
            if (options.successMessage) toast.success(options.successMessage);
            options.onSuccess?.();
          } else {
            handleResultMessage(result.message, options.fallbackMessage);
          }
        } catch (error) {
          handleError(error, options.fallbackMessage);
        }
      });
    },
    [action, handleResultMessage, handleError],
  );

  return { execute, isPending };
}
