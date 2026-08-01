import { Button } from "@goddonebianu/design-system/button";
import { Container } from "@goddonebianu/design-system/container";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("common.errors");
  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-gray-900">{t("notFoundTitle")}</h2>
        <p className="text-gray-600">{t("notFoundDesc")}</p>
        <Button variant="default" href="/">
          {t("goHome")}
        </Button>
      </div>
    </Container>
  );
}
