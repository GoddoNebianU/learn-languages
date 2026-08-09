"use client";

import { useEffect, useState } from "react";

type TabLoaderResult<T> = { success: boolean; data?: T; message?: string };

/**
 * /decks 三个 tab（"my"、"explore"、"favorites"）的共享数据加载 hook。
 * 替换原先散落在 DecksClient 里三段近乎相同的 useEffect。
 *
 * 加载以 `tab === expectedTab` 为门控，使 tab 组件可常驻挂载
 * （在 tab 切换间保留其缓存数据），只在它激活时才拉取。
 * React Compiler 自动对 `loader` 做记忆化，只要闭包依赖不变就保持引用稳定，
 * 因此调用方可以直接传普通函数。
 */
export function useDecksTabData<T>(
  tab: string,
  expectedTab: string,
  loader: () => Promise<TabLoaderResult<T>>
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
