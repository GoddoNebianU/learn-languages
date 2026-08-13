"use client";

import { useState, useEffect, useTransition } from "react";
import { Copy, Check, Trash2, Plus, AlertTriangle, BookOpen } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { Card } from "@goddonebianu/design-system/card";
import { formatDate } from "@/lib/format-date";
import { Alert } from "@goddonebianu/design-system/alert";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  actionCreateApiKey,
  actionListApiKeys,
  actionRevokeApiKey,
} from "@/modules/api-key/api-key-action";

interface ApiKeyDisplay {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export function ApiKeysSection() {
  const t = useTranslations("settings.apiKeys");
  const [keys, setKeys] = useState<ApiKeyDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadKeys = async () => {
    const result = await actionListApiKeys();
    if (result.success && result.data) {
      setKeys(
        result.data.map((k) => ({
          id: k.id,
          name: k.name,
          keyPrefix: k.keyPrefix,
          lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
          createdAt: k.createdAt.toISOString(),
        }))
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    let ignore = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync API key list from server data
    loadKeys().catch(() => {
      if (!ignore) setLoading(false);
    });
    return () => {
      ignore = true;
    };
  }, [loadKeys]);

  function handleCreate() {
    if (!newKeyName.trim()) return;
    startTransition(async () => {
      const result = await actionCreateApiKey({ name: newKeyName.trim() });
      if (result.success && result.data) {
        setCreatedKey(result.data.plaintext);
        setNewKeyName("");
        setShowCreate(false);
        await loadKeys();
      }
    });
  }

  function handleRevoke(id: string) {
    setRevokingId(id);
    startTransition(async () => {
      await actionRevokeApiKey(id);
      await loadKeys();
      setRevokingId(null);
    });
  }

  function copyKey() {
    if (!createdKey) return;
    navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Link
          href="/api-docs"
          className="inline-flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 hover:underline"
        >
          <BookOpen size={15} />
          {t("apiDocs")}
        </Link>
      </div>

      {createdKey && (
        <Alert variant="warning">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="mb-2 font-medium">{t("saveKeyWarning")}</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-white px-3 py-2 text-sm text-gray-900">
                {createdKey}
              </code>
              <Button variant="secondary" onClick={copyKey} size="sm">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? t("copied") : t("copy")}
              </Button>
              <Button variant="secondary" onClick={() => setCreatedKey(null)} size="sm">
                {t("dismiss")}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      <Card variant="flat" padding="md">
        {showCreate ? (
          <div className="mb-2 flex items-end gap-2">
            <Field label={t("keyName")} className="flex-1">
              <Input
                variant="bordered"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder={t("keyNamePlaceholder")}
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
            </Field>
            <Button variant="default" onClick={handleCreate} loading={isPending} size="default">
              {t("create")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowCreate(false);
                setNewKeyName("");
              }}
              size="default"
            >
              {t("cancel")}
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={() => setShowCreate(true)}
            leftIcon={<Plus size={16} />}
          >
            {t("createNewKey")}
          </Button>
        )}
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 text-gray-500">
          <Spinner size={16} aria-label={t("loading")} /> {t("loading")}
        </div>
      ) : keys.length === 0 ? (
        <p className="text-sm text-gray-400">{t("noKeys")}</p>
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
                    {t("created", { date: formatDate(key.createdAt) })}
                    {key.lastUsedAt && ` · ${t("lastUsed", { date: formatDate(key.lastUsedAt) })}`}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => handleRevoke(key.id)}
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
