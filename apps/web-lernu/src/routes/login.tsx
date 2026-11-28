import { useEffect, useState } from "react";
import { Link, createRoute } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Alert } from "@goddonebianu/design-system/alert";
import { Button } from "@goddonebianu/design-system/button";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { StatusMessage } from "@goddonebianu/design-system/status-message";

import { authClient } from "@/lib/auth-client";
import { isEmailNotVerifiedError } from "@/lib/auth-error-message";
import { authErrorText } from "@/lib/auth-error-text";
import {
  getSafeRedirectPath,
  navigateToSafeRedirect,
} from "@/lib/safe-redirect";
import { AuthLayout, authLinkClassName } from "@/components/auth-layout";
import { rootRoute } from "@/routes/root";

export interface RedirectSearch {
  redirect?: string;
}

export function parseRedirectSearch(
  search: Record<string, unknown>,
): RedirectSearch {
  return {
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  };
}

export const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: parseRedirectSearch,
  component: LoginPage,
});

function LoginPage() {
  const { t } = useTranslation();
  const { redirect } = loginRoute.useSearch();
  const redirectTo = getSafeRedirectPath(redirect);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resendLoading, setResendLoading] = useState(false);
  const { data: session } = authClient.useSession();

  useEffect(() => {
    if (session && redirectTo) {
      navigateToSafeRedirect(redirectTo);
    }
  }, [session, redirectTo]);

  async function handleResendVerification() {
    if (!unverifiedEmail) return;
    setResendLoading(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: unverifiedEmail,
        callbackURL: redirectTo ?? "/",
      });
      if (error) {
        toast.error(
          authErrorText(t, error, "verificationEmail", "resendFailed"),
        );
        return;
      }
      toast.success(t("auth.resendSuccess"));
      setShowResend(false);
    } catch {
      toast.error(t("auth.resendFailed"));
    } finally {
      setResendLoading(false);
    }
  }

  async function handleLogin() {
    if (!identifier.trim()) {
      setFormError(t("auth.identifierRequired"));
      return;
    }
    if (!password) {
      setFormError(t("auth.passwordRequired"));
      return;
    }

    setLoading(true);
    setFormError(null);
    setShowResend(false);

    try {
      if (identifier.includes("@")) {
        const { error } = await authClient.signIn.email({
          email: identifier.trim(),
          password,
        });
        if (error) {
          if (isEmailNotVerifiedError(error)) {
            setUnverifiedEmail(identifier.trim());
            setShowResend(true);
          }
          setFormError(authErrorText(t, error, "signIn", "loginFailed"));
          return;
        }
      } else {
        const { error } = await authClient.signIn.username({
          username: identifier.trim(),
          password,
        });
        if (error) {
          setFormError(authErrorText(t, error, "signIn", "loginFailed"));
          return;
        }
      }

      if (redirectTo) {
        navigateToSafeRedirect(redirectTo);
        return;
      }

      setSignedIn(true);
      toast.success(t("auth.signedInTitle"));
    } catch {
      setFormError(t("auth.loginFailed"));
    } finally {
      setLoading(false);
    }
  }

  if (session && redirectTo) {
    return (
      <AuthLayout title={t("common.loading")}>
        <StatusMessage icon={CheckCircle2} tone="success">
          <p>{t("common.loading")}</p>
        </StatusMessage>
      </AuthLayout>
    );
  }

  if (signedIn || session) {
    return (
      <AuthLayout title={t("auth.signedInTitle")}>
        <StatusMessage icon={CheckCircle2} tone="success">
          <p>{t("auth.signedInHint")}</p>
        </StatusMessage>
        <Link to="/logout" className={`${authLinkClassName} self-center`}>
          {t("auth.signOut")}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("auth.title")}>
      <form
        noValidate
        className="flex w-full flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleLogin();
        }}
      >
        {formError ? (
          <Alert variant="error">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </Alert>
        ) : null}

        <Field label={t("auth.usernameOrEmailPlaceholder")} required>
          <Input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Field label={t("auth.passwordPlaceholder")} required>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <div className="flex justify-end">
          <Link to="/forgot-password" className={authLinkClassName}>
            {t("auth.forgotPasswordTitle")}
          </Link>
        </div>

        {showResend ? (
          <Alert variant="warning" className="flex-col items-start gap-2">
            <p>{t("auth.emailNotVerifiedHint")}</p>
            <Button
              variant="link"
              size="sm"
              type="button"
              className="h-auto px-0"
              loading={resendLoading}
              onClick={() => {
                void handleResendVerification();
              }}
            >
              {t("auth.resendVerification")}
            </Button>
          </Alert>
        ) : null}

        <Button type="submit" fullWidth loading={loading}>
          {t("auth.confirm")}
        </Button>
      </form>

      <Link
        to="/signup"
        search={{ redirect: redirectTo ?? undefined }}
        className={`${authLinkClassName} text-center`}
      >
        {t("auth.noAccountLink")}
      </Link>
    </AuthLayout>
  );
}
