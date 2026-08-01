"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "@lernu/shared-business/error-states";

export default function Error({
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
