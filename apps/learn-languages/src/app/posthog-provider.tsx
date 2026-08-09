"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";

if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com",
    capture_pageview: false,
    capture_pageleave: true,
    persistence: "localStorage+cookie",
    autocapture: true,
  });
}

// posthog.identify() 消费的最小 user 形状。内联定义，使该客户端组件
// 无需 import 服务端 auth 类型。
export interface PostHogUser {
  id: string;
  email: string;
  username?: string | null;
  name?: string | null;
}

interface PostHogProviderProps {
  children: React.ReactNode;
  user: PostHogUser | null;
}

export function PostHogProvider({ children, user }: PostHogProviderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    if (user) {
      posthog.identify(user.id, {
        email: user.email,
        username: user.username,
        name: user.name,
      });
    } else {
      posthog.reset();
    }
  }, [user?.id, user]);

  useEffect(() => {
    if (pathname && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      const url = searchParams.toString() ? `${pathname}?${searchParams}` : pathname;
      posthog.capture("$pageview", { $current_url: url });
    }
  }, [pathname, searchParams]);

  return <PHProvider client={posthog}>{children}</PHProvider>;
}
