"use client";

import { useEffect } from "react";
import { Button } from "@goddonebianu/design-system/button";
import { Container } from "@goddonebianu/design-system/container";
import { useTranslations } from "next-intl";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common.errors");
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-gray-900">{t("title")}</h2>
        <p className="text-gray-600">{t("unexpectedRequest")}</p>
        <Button variant="default" onClick={reset}>
          {t("tryAgain")}
        </Button>
      </div>
    </Container>
  );
}
