import { useState } from "react";
import { Link, createRoute } from "@tanstack/react-router";
import { AlertCircle, MailCheck } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Alert } from "@goddonebianu/design-system/alert";
import { Button } from "@goddonebianu/design-system/button";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { StatusMessage } from "@goddonebianu/design-system/status-message";

import { authClient } from "@/lib/auth-client";
import { authErrorText } from "@/lib/auth-error-text";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { AuthLayout, authLinkClassName } from "@/components/auth-layout";
import { parseRedirectSearch, type RedirectSearch } from "@/routes/login";
import { rootRoute } from "@/routes/root";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

export const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/signup",
  validateSearch: (search: Record<string, unknown>): RedirectSearch =>
    parseRedirectSearch(search),
  component: SignupPage,
});

function SignupPage() {
  const { t } = useTranslation();
  const { redirect } = signupRoute.useSearch();
  const redirectTo = getSafeRedirectPath(redirect);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  async function handleResendVerification() {
    if (!email) return;
    setResendLoading(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: redirectTo ?? "/",
      });
      if (error) {
        toast.error(
          authErrorText(t, error, "verificationEmail", "resendFailed"),
        );
        return;
      }
      toast.success(t("auth.resendSuccess"));
    } catch {
      toast.error(t("auth.resendFailed"));
    } finally {
      setResendLoading(false);
    }
  }

  async function handleSignUp() {
    const trimmedName = name.trim();
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormError(t("auth.nameRequired"));
      return;
    }
    if (!trimmedUsername || !trimmedEmail || !password || !confirmPassword) {
      setFormError(t("auth.fillAllFields"));
      return;
    }
    if (trimmedUsername.length < 3) {
      setFormError(t("auth.usernameTooShort"));
      return;
    }
    if (trimmedUsername.length > 30) {
      setFormError(t("auth.usernameTooLong"));
      return;
    }
    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      setFormError(t("auth.usernameInvalid"));
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFormError(t("auth.invalidEmail"));
      return;
    }
    if (password.length < 8) {
      setFormError(t("auth.passwordTooShort"));
      return;
    }
    if (password !== confirmPassword) {
      setFormError(t("auth.passwordsNotMatch"));
      return;
    }

    setLoading(true);
    setFormError(null);

    try {
      const { error } = await authClient.signUp.email({
        name: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        password,
        callbackURL: redirectTo ?? "/",
      });
      if (error) {
        setFormError(authErrorText(t, error, "signUp", "signUpFailed"));
        return;
      }
      setVerificationSent(true);
      toast.success(t("auth.verificationEmailSent"));
    } catch {
      setFormError(t("auth.signUpFailed"));
    } finally {
      setLoading(false);
    }
  }

  if (verificationSent) {
    return (
      <AuthLayout title={t("auth.verifyYourEmail")}>
        <StatusMessage icon={MailCheck} tone="success">
          <p>{t("auth.verificationEmailSentHint", { email: email.trim() })}</p>
        </StatusMessage>
        <Button
          variant="secondary"
          type="button"
          fullWidth
          loading={resendLoading}
          onClick={() => {
            void handleResendVerification();
          }}
        >
          {t("auth.resendVerification")}
        </Button>
        <Link
          to="/login"
          search={{ redirect: redirectTo ?? undefined }}
          className={`${authLinkClassName} self-center`}
        >
          {t("auth.backToLogin")}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("auth.signUpTitle")}>
      <form
        noValidate
        className="flex w-full flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSignUp();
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

        <Field label={t("auth.namePlaceholder")} required>
          <Input
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Field
          label={t("auth.usernamePlaceholder")}
          helperText={t("auth.usernameInvalid")}
          required
        >
          <Input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Field label={t("auth.emailPlaceholder")} required>
          <Input
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Field
          label={t("auth.passwordPlaceholder")}
          helperText={t("auth.passwordTooShort")}
          required
        >
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Field label={t("auth.confirmPasswordPlaceholder")} required>
          <Input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setFormError(null);
            }}
          />
        </Field>

        <Button type="submit" fullWidth loading={loading}>
          {t("auth.confirm")}
        </Button>
      </form>

      <Link
        to="/login"
        search={{ redirect: redirectTo ?? undefined }}
        className={`${authLinkClassName} text-center`}
      >
        {t("auth.hasAccountLink")}
      </Link>
    </AuthLayout>
  );
}
