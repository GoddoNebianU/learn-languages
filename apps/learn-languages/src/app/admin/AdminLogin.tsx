"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useTranslations } from "next-intl";
import { actionAdminLogin } from "@/modules/admin/admin-action";

interface AdminLoginProps {}

export function AdminLogin(_props: AdminLoginProps) {
  const t = useTranslations("admin.login");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!password || password.length < 6) {
      setError(t("passwordMinLength"));
      return;
    }

    const formData = new FormData();
    formData.set("password", password);

    startTransition(async () => {
      const result = await actionAdminLogin(formData);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-4">
        <Field label={t("password")} errorText={error || undefined}>
          <div className="relative">
            <Input
              variant="bordered"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("enterPasswordPlaceholder")}
              disabled={isPending}
            />
            <IconButton
              tone="muted"
              shape="round"
              icon={showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? t("hidePassword") : t("showPassword")}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </Field>

        <Button variant="default" type="submit" className="w-full" disabled={isPending}>
          {isPending ? t("pleaseWait") : t("login")}
        </Button>
      </form>
    </>
  );
}
