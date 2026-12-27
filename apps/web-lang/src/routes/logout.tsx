import { useEffect } from "react";
import { createRoute, useNavigate } from "@tanstack/react-router";
import { t } from "@/lib/i18n";

import { Spinner } from "@/ui/spinner";
import { Text } from "@/ui/text";

import { AuthLayout } from "@/components/auth-layout";
import { rootRoute } from "@/routes/root";

export const logoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/logout",
  component: LogoutPage,
});

function LogoutPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function signOut() {
      try {
        // Same-origin logout: the server clears the session cookie.
        await fetch("/api/logout", {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // Network failures still leave the gateway; the session cookie will
        // expire on its own.
      } finally {
        if (active) {
          void navigate({ to: "/login", replace: true });
        }
      }
    }

    void signOut();

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <AuthLayout title={t("auth.signingOut")}>
      <div className="flex flex-col items-center gap-4 py-2">
        <Spinner size={28} aria-label={t("common.loading")} />
        <Text tone="muted" size="sm" align="center">
          {t("auth.signingOut")}
        </Text>
      </div>
    </AuthLayout>
  );
}
