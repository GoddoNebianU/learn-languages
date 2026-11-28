import { useState } from "react";
import { Link, createRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, KeyRound, ShieldCheck } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Alert } from "@goddonebianu/design-system/alert";
import { Button } from "@goddonebianu/design-system/button";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { StatusMessage } from "@goddonebianu/design-system/status-message";

import { authClient } from "@/lib/auth-client";
import { authErrorText } from "@/lib/auth-error-text";
import { AuthLayout, authLinkClassName } from "@/components/auth-layout";
import { rootRoute } from "@/routes/root";

interface ResetSearch {
  token?: string;
}

export const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-password",
  validateSearch: (search: Record<string, unknown>): ResetSearch => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { t } = useTranslation();
  const { token } = resetPasswordRoute.useSearch();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleResetPassword() {
    if (!password || !confirmPassword) {
      setFormError(t("auth.fillAllFields"));
      return;
    }
    if (password !== confirmPassword) {
      setFormError(t("auth.passwordsNotMatch"));
      return;
    }
    if (password.length < 8) {
      setFormError(t("auth.passwordTooShort"));
      return;
    }
    if (!token) {
      setFormError(t("auth.invalidToken"));
      return;
    }

    setLoading(true);
    setFormError(null);

    try {
      const { error } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (error) {
        setFormError(
          authErrorText(t, error, "resetPassword", "resetPasswordFailed"),
        );
        return;
      }
      setSuccess(true);
      toast.success(t("auth.resetPasswordSuccess"));
      window.setTimeout(() => {
        void navigate({ to: "/login" });
      }, 2000);
    } catch {
      setFormError(t("auth.resetPasswordFailed"));
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <AuthLayout title={t("auth.resetPasswordSuccessTitle")}>
        <StatusMessage icon={ShieldCheck} tone="success">
          <p>{t("auth.resetPasswordSuccessHint")}</p>
        </StatusMessage>
        <Link to="/login" className={`${authLinkClassName} self-center`}>
          {t("auth.backToLogin")}
        </Link>
      </AuthLayout>
    );
  }

  if (!token) {
    return (
      <AuthLayout title={t("auth.invalidToken")}>
        <StatusMessage icon={KeyRound} tone="warning">
          <p>{t("auth.invalidTokenHint")}</p>
        </StatusMessage>
        <Link
          to="/forgot-password"
          className={`${authLinkClassName} self-center`}
        >
          {t("auth.requestNewToken")}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("auth.resetPassword")}>
      <form
        noValidate
        className="flex w-full flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleResetPassword();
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

        <Field
          label={t("auth.newPassword")}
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
          {t("auth.resetPassword")}
        </Button>
      </form>

      <Link to="/login" className={`${authLinkClassName} text-center`}>
        {t("auth.backToLogin")}
      </Link>
    </AuthLayout>
  );
}
