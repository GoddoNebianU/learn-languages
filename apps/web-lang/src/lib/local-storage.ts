/**
 * Zod-validated localStorage wrapper.
 *
 * Untrusted storage: corrupt or stale JSON must degrade to `null`, never crash
 * the page.
 */
import { z } from "zod";

import { errorMessage } from "@/lib/errors";

interface LocalStorageOperator<T> {
  get: () => T | null;
  set: (value: T) => void;
}

export function getLocalStorageOperator<T extends z.ZodType>(
  key: string,
  schema: T
): LocalStorageOperator<z.infer<T>> {
  const get = (): z.infer<T> | null => {
    try {
      const item = localStorage.getItem(key);
      if (item === null) return null;

      const result = schema.safeParse(JSON.parse(item));
      if (!result.success) {
        console.warn(`[localStorage] Invalid data for "${key}":`, result.error.message);
        return null;
      }
      return result.data;
    } catch (error) {
      console.error(`[localStorage] Read failed for "${key}":`, errorMessage(error, "Unknown"));
      return null;
    }
  };

  const set = (value: z.infer<T>): void => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`[localStorage] Write failed for "${key}":`, errorMessage(error, "Unknown"));
    }
  };

  return { get, set };
}
