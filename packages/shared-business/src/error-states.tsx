/* ==========================================================================
 * error-states.tsx — shared error boundary + 404 presentational components
 *
 * Each app creates its own app/error.tsx and app/not-found.tsx (Next.js route
 * handlers) that delegate to these. The shared components read translations
 * from the `shared.Errors` namespace so the strings are centralized in the
 * shared-business message bundle.
 *
 * ErrorState is a client component (Next.js error.tsx must be "use client").
 * NotFoundState is a server component (Next.js not-found.tsx can be async).
 * ========================================================================== */
import { Button } from "@goddonebianu/design-system/button";
import { Container } from "@goddonebianu/design-system/container";

/** Client-side error boundary body. Call from app/error.tsx. */
export function ErrorState({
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

/** Server-side 404 body. Call from app/not-found.tsx. */
export function NotFoundState({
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
        <Button variant="default" href="/">
          {goHomeLabel}
        </Button>
      </div>
    </Container>
  );
}
