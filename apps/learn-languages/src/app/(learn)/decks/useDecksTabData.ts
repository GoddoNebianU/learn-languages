"use client";

import { useEffect, useState } from "react";

type TabLoaderResult<T> = { success: boolean; data?: T; message?: string };

/**
 * Shared data-loading hook for the three /decks tabs ("my", "explore",
 * "favorites"). Replaces the three near-identical useEffect blocks that
 * previously lived in DecksClient.
 *
 * Loading is gated on `tab === expectedTab` so a tab component can stay
 * mounted (preserving its cached data across tab switches) and only fetch
 * when it becomes active. Callers MUST memoize `loader` (e.g. with
 * useCallback) so its identity is stable between renders.
 */
export function useDecksTabData<T>(
  tab: string,
  expectedTab: string,
  loader: () => Promise<TabLoaderResult<T>>,
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (tab !== expectedTab || loaded) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await loader();
        if (cancelled) return;
        if (result.success && result.data) {
          setData(result.data);
        }
      } catch {
        if (cancelled) return;
      }
      setLoading(false);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, expectedTab, loaded, loader]);

  return { data, loading, loaded, setData, reload: () => setLoaded(false) };
}
