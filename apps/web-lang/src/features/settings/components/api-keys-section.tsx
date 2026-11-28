import { Link } from "@tanstack/react-router";
import { AlertTriangle, BookOpen, Check, Copy, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Alert } from "@goddonebianu/design-system/alert";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { Spinner } from "@goddonebianu/design-system/spinner";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { formatDate } from "@/lib/format-date";
import { useAuthToast } from "@/lib/use-auth-toast";
import { apiKeyListSchema, createdApiKeySchema, type ApiKey } from "@/features/settings/types";

export function ApiKeysSection() {
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadKeys = async () => {
    try {
      const result = await callAction<unknown>("listApiKeys");
      const data = parseActionData(apiKeyListSchema, result);
      if (data) setKeys(data);
    } catch {
      setKeys([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadKeys();
  }, []);

  const handleCreate = async () => {
    if (!newKeyName.trim()) return;
    setCreating(true);
    try {
      const result = await callAction<unknown>("createApiKey", { name: newKeyName.trim() });
      const data = parseActionData(createdApiKeySchema, result);
      if (result.success && data) {
        setCreatedKey(data.plaintext);
        setNewKeyName("");
        setShowCreate(false);
        await loadKeys();
      } else {
        handleResultMessage(result.message);
      }
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    try {
      const result = await callAction("revokeApiKey", { id });
      if (!result.success) handleResultMessage(result.message);
      await loadKeys();
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setRevokingId(null);
    }
  };

  const copyKey = async () => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Link
          to="/api-docs"
          className="inline-flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 hover:underline"
        >
          <BookOpen size={15} />
          {t("settings.apiKeys.apiDocs")}
        </Link>
      </div>

      {createdKey && (
        <Alert variant="warning">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="mb-2 font-medium">{t("settings.apiKeys.saveKeyWarning")}</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-white px-3 py-2 text-sm text-gray-900">
                {createdKey}
              </code>
              <Button variant="secondary" onClick={() => void copyKey()} size="sm">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? t("settings.apiKeys.copied") : t("settings.apiKeys.copy")}
              </Button>
              <Button variant="secondary" onClick={() => setCreatedKey(null)} size="sm">
                {t("settings.apiKeys.dismiss")}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      <Card variant="flat" padding="md">
        {showCreate ? (
          <div className="mb-2 flex items-end gap-2">
            <Field label={t("settings.apiKeys.keyName")} className="flex-1">
              <Input
                variant="bordered"
                value={newKeyName}
                onChange={(event) => setNewKeyName(event.target.value)}
                placeholder={t("settings.apiKeys.keyNamePlaceholder")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handleCreate();
                }}
              />
            </Field>
            <Button
              variant="default"
              onClick={() => void handleCreate()}
              loading={creating}
              size="default"
            >
              {t("settings.apiKeys.create")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowCreate(false);
                setNewKeyName("");
              }}
              size="default"
            >
              {t("settings.apiKeys.cancel")}
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={() => setShowCreate(true)}
            leftIcon={<Plus size={16} />}
          >
            {t("settings.apiKeys.createNewKey")}
          </Button>
        )}
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 text-gray-500">
          <Spinner size={16} aria-label={t("settings.apiKeys.loading")} />{" "}
          {t("settings.apiKeys.loading")}
        </div>
      ) : keys.length === 0 ? (
        <p className="text-sm text-gray-400">{t("settings.apiKeys.noKeys")}</p>
      ) : (
        <Card variant="flat" padding="none">
          <div className="divide-y divide-gray-100">
            {keys.map((key) => (
              <div
                key={key.id}
                className="flex items-center justify-between gap-4 px-4 py-3 first:rounded-t-lg last:rounded-b-lg"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">{key.name}</span>
                    <code className="text-xs text-gray-400">{key.keyPrefix}...</code>
                  </div>
                  <div className="text-xs text-gray-400">
                    {t("settings.apiKeys.created", { date: formatDate(key.createdAt) })}
                    {key.lastUsedAt &&
                      ` · ${t("settings.apiKeys.lastUsed", { date: formatDate(key.lastUsedAt) })}`}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => void handleRevoke(key.id)}
                  loading={revokingId === key.id}
                  size="sm"
                  className="text-error-500 hover:bg-error-50"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
