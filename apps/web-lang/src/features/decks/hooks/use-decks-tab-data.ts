import { useEffect, useRef, useState } from "react";

type TabLoaderResult<T> = { success: boolean; data?: T; message?: string };

/**
 * Shared loader for the three `/decks` tabs. Tabs stay mounted (hidden via CSS)
 * so their data survives tab switches; `tab === expectedTab` gates the fetch.
 */
export function useDecksTabData<T>(
  tab: string,
  expectedTab: string,
  loader: () => Promise<TabLoaderResult<T>>
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  useEffect(() => {
    if (tab !== expectedTab || loaded) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await loaderRef.current();
        if (cancelled) return;
        if (result.success && result.data !== undefined) {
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
  }, [tab, expectedTab, loaded]);

  return { data, loading, loaded, setData, reload: () => setLoaded(false) };
}
