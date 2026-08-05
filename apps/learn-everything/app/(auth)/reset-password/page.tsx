import { Suspense } from "react";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { getTranslations } from "next-intl/server";
import { ResetPasswordClient } from "./ResetPasswordClient";

export default async function ResetPasswordPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<Spinner aria-label={t("loading")} />}>
      <ResetPasswordClient />
    </Suspense>
  );
}
