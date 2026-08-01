import Link from "next/link";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Container } from "@goddonebianu/design-system/container";
import { Button } from "@goddonebianu/design-system/button";
import { auth } from "@/lib/auth";
import { hostLogoutUrl, loginRedirectUrl } from "@/lib/auth-redirect";

/**
 * Top navigation — brand on the left, auth state on the right.
 *
 * Server component: reads the cross-subdomain session cookie directly via
 * auth.api.getSession. Logged-out users see a "Sign in" button that hops to
 * the lernu.cc host with `?redirect=<absolute together URL>`; logged-in users
 * see their display name and a "Sign out" button that hops to the host's
 * /logout (only the host can clear the `.lernu.cc` cookie it set).
 */
export async function Navbar() {
  const t = await getTranslations("navbar");
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user ?? null;
  const displayName = user ? (user.displayUsername ?? user.username ?? user.name) : null;

  return (
    <header className="border-b border-border bg-card shadow-sm">
      <Container size="2xl" padding="sm" className="flex h-16 items-center justify-between">
        <Link
          href="/"
          className="text-lg font-bold text-foreground transition-colors hover:text-primary-600"
        >
          {t("brand")}
        </Link>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-muted-foreground sm:inline">{displayName}</span>
              <Button variant="outline" size="sm" href={hostLogoutUrl()}>
                {t("logout")}
              </Button>
            </>
          ) : (
            <Button variant="default" size="sm" href={loginRedirectUrl("/")}>
              {t("login")}
            </Button>
          )}
        </div>
      </Container>
    </header>
  );
}
