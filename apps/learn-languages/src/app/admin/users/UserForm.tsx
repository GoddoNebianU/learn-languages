"use client";

import { ReactNode, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";

export interface UserFormValues {
  name: string;
  email: string;
  username: string;
  password: string;
}

export interface UserFormInitialValues {
  name: string;
  email: string;
  username: string;
}

export interface UserFormRenderApi {
  fields: ReactNode;
  actions: ReactNode;
}

interface UserFormProps {
  mode: "create" | "edit";
  initialValues?: UserFormInitialValues;
  isUsernameLocked?: boolean;
  usernameHelperText?: string;
  onSubmit: (data: UserFormValues) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
  children: (api: UserFormRenderApi) => ReactNode;
}

export function UserForm({
  mode,
  initialValues,
  isUsernameLocked = false,
  usernameHelperText,
  onSubmit,
  onCancel,
  submitLabel,
  children,
}: UserFormProps) {
  const t = useTranslations("admin.users");
  const [name, setName] = useState(initialValues?.name ?? "");
  const [email, setEmail] = useState(initialValues?.email ?? "");
  const [username, setUsername] = useState(initialValues?.username ?? "");
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  const isCreate = mode === "create";
  const canSubmit =
    !!name &&
    !!email &&
    username.length >= 3 &&
    (mode === "edit" || password.length >= 8) &&
    !isPending;

  function handleSubmit() {
    if (!canSubmit) return;
    startTransition(async () => {
      await onSubmit({ name, email, username, password });
    });
  }

  const nameField = (
    <Field label={t("name")}>
      <Input
        variant="bordered"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("namePlaceholder")}
      />
    </Field>
  );

  const usernameField = (
    <Field label={t("username")} helperText={usernameHelperText}>
      <Input
        variant="bordered"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder={t("usernamePlaceholder")}
        disabled={isUsernameLocked}
      />
    </Field>
  );

  const emailField = (
    <Field label={t("email")}>
      <Input
        variant="bordered"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="user@example.com"
      />
    </Field>
  );

  const passwordField = (
    <Field
      label={isCreate ? t("password") : t("newPassword")}
      helperText={isCreate ? undefined : t("newPasswordHint")}
    >
      <Input
        variant="bordered"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={isCreate ? t("passwordPlaceholder") : t("passwordKeepBlank")}
      />
    </Field>
  );

  const fields = isCreate ? (
    <div className="grid grid-cols-2 gap-4">
      {nameField}
      {usernameField}
      {emailField}
      {passwordField}
    </div>
  ) : (
    <div className="space-y-4">
      {nameField}
      {usernameField}
      {emailField}
      {passwordField}
    </div>
  );

  const submitButton = (
    <Button variant="default" onClick={handleSubmit} disabled={!canSubmit} loading={isPending}>
      {submitLabel}
    </Button>
  );

  const cancelButton = onCancel ? (
    <Button variant="secondary" onClick={onCancel}>
      {t("cancel")}
    </Button>
  ) : null;

  // Create form order: submit then cancel. Edit modal order: cancel then submit.
  const actions = isCreate ? (
    <>
      {submitButton}
      {cancelButton}
    </>
  ) : (
    <>
      {cancelButton}
      {submitButton}
    </>
  );

  return <>{children({ fields, actions })}</>;
}
