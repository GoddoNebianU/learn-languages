/* ==========================================================================
 * not-found-page.tsx — 各 app 的 app/not-found.tsx 共享 glue
 *
 * 服务端组件（async）：从 `shared.Errors` 命名空间读取文案，委托给同包的
 * NotFoundState 纯展示组件。5 个 app 的 not-found.tsx 是指向本模块的薄
 * re-export。
 * ========================================================================== */
import { getTranslations } from "next-intl/server";
import { NotFoundState } from "./error-states";

export default async function NotFoundPage() {
  const t = await getTranslations("shared.Errors");
  return (
    <NotFoundState
      title={t("notFoundTitle")}
      description={t("notFoundDesc")}
      goHomeLabel={t("goHome")}
    />
  );
}
