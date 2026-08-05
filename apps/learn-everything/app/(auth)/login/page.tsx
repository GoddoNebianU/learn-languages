import { Suspense } from "react";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { getTranslations } from "next-intl/server";
import { LoginClient } from "./LoginClient";

// learn-everything is the always-open auth host — there is no capability gate
// (unlike learn-languages' `hasCapability("signup")` 404 guard). Suspense is
// required because LoginClient reads `useSearchParams` (Next.js 16 PPR rule).
export default async function LoginPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<Spinner aria-label={t("loading")} />}>
      <LoginClient />
    </Suspense>
  );
}
