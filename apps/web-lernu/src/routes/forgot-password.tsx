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

import { AuthLayout, authLinkClassName } from "@/components/auth-layout";
import { rootRoute } from "@/routes/root";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleResetRequest() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError(t("auth.emailRequired"));
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFormError(t("auth.forgotPassword.invalidEmail"));
      return;
    }

    setLoading(true);
    setFormError(null);

    try {
      await fetch("/api/forgot-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      // The endpoint answers 200 regardless of whether the address exists,
      // so never branch on the response here — that would leak enumeration.
      setSent(true);
      toast.success(t("auth.resetPasswordEmailSentHint"));
    } catch {
      toast.error(t("auth.forgotPassword.sendFailed"));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout title={t("auth.checkYourEmail")}>
        <StatusMessage icon={MailCheck} tone="success">
          <p>{t("auth.resetPasswordEmailSentHint")}</p>
        </StatusMessage>
        <Link to="/login" className={`${authLinkClassName} self-center`}>
          {t("auth.backToLogin")}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t("auth.forgotPasswordTitle")}
      subtitle={t("auth.forgotPasswordHint")}
    >
      <form
        noValidate
        className="flex w-full flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleResetRequest();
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

        <Button type="submit" fullWidth loading={loading}>
          {t("auth.sendResetEmail")}
        </Button>
      </form>

      <Link to="/login" className={`${authLinkClassName} text-center`}>
        {t("auth.backToLogin")}
      </Link>
    </AuthLayout>
  );
}
