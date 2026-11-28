import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Container } from "@goddonebianu/design-system/container";

function ErrorState({
  title,
  message,
  tryAgainLabel,
  onReset,
}: {
  title: string;
  message: string;
  tryAgainLabel: string;
  onReset: () => void;
}) {
  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">{message}</p>
        <Button variant="default" onClick={onReset}>
          {tryAgainLabel}
        </Button>
      </div>
    </Container>
  );
}

function NotFoundState({
  title,
  description,
  goHomeLabel,
}: {
  title: string;
  description: string;
  goHomeLabel: string;
}) {
  return (
    <Container size="md">
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
        <Button asChild variant="default">
          <Link to="/">{goHomeLabel}</Link>
        </Button>
      </div>
    </Container>
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  const message =
    error instanceof Error && error.message ? error.message : undefined;
  return (
    <ErrorState
      title={t("shared.Errors.title")}
      message={message ?? t("shared.Errors.unexpected")}
      tryAgainLabel={t("shared.Errors.tryAgain")}
      onReset={reset}
    />
  );
}

export function RouteNotFound() {
  const { t } = useTranslation();
  return (
    <NotFoundState
      title={t("shared.Errors.notFoundTitle")}
      description={t("shared.Errors.notFoundDesc")}
      goHomeLabel={t("shared.Errors.goHome")}
    />
  );
}
