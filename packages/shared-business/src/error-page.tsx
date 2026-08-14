/* ==========================================================================
 * error-page.tsx — 各 app 的 app/error.tsx 共享 glue
 *
 * 从 `shared.Errors` 命名空间读取文案，委托给同包的 ErrorState 纯展示组件。
 * 5 个 app 的 error.tsx 是指向本模块的薄 re-export（保留 "use client" 指令
 * 以满足 Next.js 客户端边界校验）。
 * ========================================================================== */
"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "./error-states";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("shared.Errors");
  return (
    <ErrorState
      title={t("title")}
      message={error.message || t("unexpected")}
      tryAgainLabel={t("tryAgain")}
      onReset={reset}
    />
  );
}
