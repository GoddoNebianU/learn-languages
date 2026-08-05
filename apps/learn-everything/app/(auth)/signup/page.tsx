import { Suspense } from "react";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { getTranslations } from "next-intl/server";
import { SignUpClient } from "./SignUpClient";

export default async function SignUpPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<Spinner aria-label={t("loading")} />}>
      <SignUpClient />
    </Suspense>
  );
}
