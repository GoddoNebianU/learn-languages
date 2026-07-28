"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Gauge, Mail, Volume2, Server, ToggleLeft, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Switch } from "@goddonebianu/design-system/switch";
import { Field } from "@goddonebianu/design-system/field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCapabilityStore } from "@/lib/capability/capability-store";
import { useTranslations } from "next-intl";
import { actionAdminLogout, actionUpdateAdminSettings } from "@/modules/admin/admin-action";

interface AdminSettingsProps {
  initialSettings: {
    capabilities: { signup: boolean; userProfile: boolean; social: boolean; email: boolean };
    services: {
      llm: { apiKey: string; apiUrl: string; modelName: string };
      tts: {
        apiKey: string;
      };
      smtp: {
        host: string;
        port: number;
        secure: boolean;
        user: string;
        pass: string;
        from: string;
      };
      rateLimit?: { dailyLimit: string };
    };
  };
}

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card variant="bordered" padding="md">
      <div className="mb-4 flex items-center gap-2">
        <span className="text-gray-500">{icon}</span>
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const t = useTranslations("admin.settings");
  const [show, setShow] = useState(false);
  return (
    <Field label={label}>
      <div className="relative">
        <Input
          variant="bordered"
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
        <IconButton
          tone="muted"
          shape="round"
          icon={show ? <EyeOff size={18} /> : <Eye size={18} />}
          onClick={() => setShow(!show)}
          aria-label={show ? t("hidePassword") : t("showPassword")}
          className="absolute top-1/2 right-2 -translate-y-1/2"
        />
      </div>
    </Field>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <Input
        variant="bordered"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </Field>
  );
}

function ToggleField({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5">
        <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
      </div>
      <div>
        <span className="text-sm font-medium text-gray-900">{label}</span>
        <p className="text-xs text-gray-500">{description}</p>
      </div>
    </div>
  );
}

export function AdminSettings({ initialSettings }: AdminSettingsProps) {
  const t = useTranslations("admin.settings");
  const router = useRouter();
  const { handleResultMessage } = useAuthToast();
  const [isSaving, startSaveTransition] = useTransition();
  const [isLoggingOut, startLogoutTransition] = useTransition();

  const [caps, setCaps] = useState(initialSettings.capabilities);
  const [llm, setLlm] = useState(initialSettings.services.llm);
  const [tts, setTts] = useState(initialSettings.services.tts);
  const [smtp, setSmtp] = useState(initialSettings.services.smtp);
  const [rateLimit, setRateLimit] = useState<{ dailyLimit: string }>(
    initialSettings.services.rateLimit ?? { dailyLimit: "30" }
  );

  function updateLlm(key: keyof typeof llm, value: string) {
    setLlm((prev) => ({ ...prev, [key]: value }));
  }

  function updateSmtp(key: keyof typeof smtp, value: string | boolean | number) {
    setSmtp((prev) => ({ ...prev, [key]: value }));
  }

  function updateTts(key: keyof typeof tts, value: string) {
    setTts((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    startSaveTransition(async () => {
      const result = await actionUpdateAdminSettings({
        capabilities: caps,
        services: { llm, tts, smtp, rateLimit },
      });

      if (result.success) {
        useCapabilityStore.getState().updateAll({
          signup: caps.signup,
          userProfile: caps.userProfile,
          social: caps.social,
          email: caps.email,
        });
        router.refresh();
        toast.success(result.message);
      } else {
        handleResultMessage(result.message);
      }
    });
  }

  function handleLogout() {
    startLogoutTransition(async () => {
      await actionAdminLogout();
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="space-y-6">
        <Link href="/admin/users" className="block">
          <Card variant="bordered" padding="md">
            <div className="flex items-center gap-3">
              <Users size={20} className="text-gray-500" />
              <div>
                <span className="block text-sm font-medium text-gray-900">
                  {t("userManagement")}
                </span>
                <span className="block text-xs text-gray-500">{t("userManagementDesc")}</span>
              </div>
            </div>
          </Card>
        </Link>

        <SectionCard icon={<ToggleLeft size={20} />} title={t("featureFlags")}>
          <div className="space-y-3">
            <ToggleField
              label={t("userRegistration")}
              description={t("userRegistrationDesc")}
              checked={caps.signup}
              onChange={(v) => setCaps((p) => ({ ...p, signup: v }))}
            />
            <ToggleField
              label={t("userProfiles")}
              description={t("userProfilesDesc")}
              checked={caps.userProfile}
              onChange={(v) => setCaps((p) => ({ ...p, userProfile: v }))}
            />
            <ToggleField
              label={t("socialFeatures")}
              description={t("socialFeaturesDesc")}
              checked={caps.social}
              onChange={(v) => setCaps((p) => ({ ...p, social: v }))}
            />
            <ToggleField
              label={t("emailFeatures")}
              description={t("emailFeaturesDesc")}
              checked={caps.email}
              onChange={(v) => setCaps((p) => ({ ...p, email: v }))}
            />
          </div>
        </SectionCard>

        <SectionCard icon={<Server size={20} />} title={t("llmService")}>
          <div className="space-y-4">
            <PasswordInput
              label={t("apiKey")}
              value={llm.apiKey}
              onChange={(v) => updateLlm("apiKey", v)}
              placeholder="sk-..."
            />
            <LabeledInput
              label={t("apiUrl")}
              value={llm.apiUrl}
              onChange={(v) => updateLlm("apiUrl", v)}
              placeholder="https://api.openai.com/v1/chat/completions"
            />
            <LabeledInput
              label={t("modelName")}
              value={llm.modelName}
              onChange={(v) => updateLlm("modelName", v)}
              placeholder="gpt-4"
            />
          </div>
        </SectionCard>

        <SectionCard icon={<Volume2 size={20} />} title={t("ttsService")}>
          <div className="space-y-4">
            <PasswordInput
              label={t("inferenceApiKey")}
              value={tts.apiKey}
              onChange={(v) => updateTts("apiKey", v)}
              placeholder="inf_..."
            />
          </div>
        </SectionCard>

        <SectionCard icon={<Mail size={20} />} title={t("smtpService")}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <LabeledInput
                label={t("host")}
                value={smtp.host}
                onChange={(v) => updateSmtp("host", v)}
                placeholder="smtp.example.com"
              />
              <LabeledInput
                label={t("port")}
                value={smtp.port}
                onChange={(v) => updateSmtp("port", v)}
                type="number"
                placeholder="587"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <LabeledInput
                label={t("username")}
                value={smtp.user}
                onChange={(v) => updateSmtp("user", v)}
                placeholder="user@example.com"
              />
              <PasswordInput
                label={t("password")}
                value={smtp.pass}
                onChange={(v) => updateSmtp("pass", v)}
                placeholder="SMTP password"
              />
            </div>
            <LabeledInput
              label={t("fromAddress")}
              value={smtp.from}
              onChange={(v) => updateSmtp("from", v)}
              placeholder="noreply@example.com"
            />
            <div className="flex items-center gap-2">
              <Switch
                checked={smtp.secure}
                onCheckedChange={(v) => updateSmtp("secure", v)}
                aria-label={t("useSslTls")}
              />
              <span className="text-sm font-medium text-gray-700">{t("useSslTls")}</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={<Gauge size={20} />} title={t("rateLimiting")}>
          <div className="space-y-4">
            <LabeledInput
              label={t("dailyAiLimit")}
              value={String(rateLimit.dailyLimit ?? "30")}
              onChange={(v) =>
                setRateLimit((prev: { dailyLimit: string }) => ({ ...prev, dailyLimit: v }))
              }
              type="number"
              placeholder="30"
            />
            <p className="text-xs text-gray-500">{t("dailyAiLimitDesc")}</p>
          </div>
        </SectionCard>

        <div className="flex items-center gap-4">
          <Button variant="default" onClick={handleSave} loading={isSaving}>
            {isSaving ? t("saving") : t("saveAllSettings")}
          </Button>
          <Button variant="secondary" onClick={handleLogout} loading={isLoggingOut}>
            {t("logout")}
          </Button>
        </div>
      </div>
    </>
  );
}
