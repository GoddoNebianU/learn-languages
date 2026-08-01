import { getTranslations } from "next-intl/server";
import { NotFoundState } from "@lernu/shared-business/error-states";

export default async function NotFound() {
  const t = await getTranslations("shared.Errors");
  return (
    <NotFoundState
      title={t("notFoundTitle")}
      description={t("notFoundDesc")}
      goHomeLabel={t("goHome")}
    />
  );
}
