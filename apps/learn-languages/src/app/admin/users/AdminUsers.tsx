"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  UserPlus,
  Trash2,
  CheckCircle2,
  Circle,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Modal } from "@goddonebianu/design-system/modal";
import { Table, THead, TBody, TR, TH, TD } from "@goddonebianu/design-system/table";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { PageHeader } from "@/components/ui/PageHeader";
import { useTranslations } from "next-intl";
import {
  actionCreateUser,
  actionDeleteUser,
  actionSetUserEmailVerified,
  actionUpdateUser,
} from "@/modules/admin/admin-action";
import type { AdminUserRow } from "@/modules/admin/admin-repository";
import { UserForm, type UserFormValues } from "./UserForm";

interface AdminUsersProps {
  initialUsers: AdminUserRow[];
  initialSearch: string;
}

export function AdminUsers({ initialUsers, initialSearch }: AdminUsersProps) {
  const t = useTranslations("admin.users");
  const router = useRouter();
  const { handleResultMessage } = useAuthToast();
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState(initialSearch);
  const [showCreate, setShowCreate] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [isToggling, startToggleTransition] = useTransition();

  function handleSearch(value: string) {
    setSearch(value);
    const params = new URLSearchParams(value ? { search: value } : {});
    router.replace(`/admin/users?${params.toString()}`);
  }

  async function handleCreate(data: UserFormValues) {
    const result = await actionCreateUser(data);
    if (result.success && result.data) {
      setUsers((prev) => [result.data as AdminUserRow, ...prev]);
      setShowCreate(false);
      toast.success(result.message);
    } else {
      handleResultMessage(result.message);
    }
  }

  async function handleUpdate(data: UserFormValues) {
    if (!editingUser) return;
    const result = await actionUpdateUser({
      userId: editingUser.id,
      name: data.name,
      email: data.email,
      username: data.username,
      password: data.password || undefined,
    });
    if (result.success) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? { ...u, name: data.name, email: data.email, username: data.username }
            : u
        )
      );
      setEditingUser(null);
      toast.success(result.message);
    } else {
      handleResultMessage(result.message);
    }
  }

  function handleDelete(userId: string) {
    startDeleteTransition(async () => {
      const result = await actionDeleteUser(userId);
      if (result.success) {
        setUsers((prev) => prev.filter((u) => u.id !== userId));
        setConfirmingId(null);
        toast.success(result.message);
      } else {
        handleResultMessage(result.message);
      }
    });
  }

  function handleToggleVerified(user: AdminUserRow) {
    startToggleTransition(async () => {
      setTogglingId(user.id);
      const result = await actionSetUserEmailVerified(user.id, !user.emailVerified);
      if (result.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, emailVerified: !u.emailVerified } : u))
        );
        toast.success(result.message);
      } else {
        handleResultMessage(result.message);
      }
      setTogglingId(null);
    });
  }

  const isSingleUserMode = process.env.NEXT_PUBLIC_AUTH_MODE === "single";
  const isSystemAdmin = (u: { username: string }) => isSingleUserMode && u.username === "admin";

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/admin">
            <Button variant="secondary">
              <ArrowLeft size={16} />
              {t("backToSettings")}
            </Button>
          </Link>
          <Button variant="default" onClick={() => setShowCreate(!showCreate)}>
            <UserPlus size={16} />
            {t("createUser")}
          </Button>
        </div>

        {showCreate && (
          <Card variant="bordered" padding="md">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">{t("newUser")}</h2>
            <UserForm
              mode="create"
              submitLabel={t("create")}
              onSubmit={handleCreate}
              onCancel={() => setShowCreate(false)}
            >
              {({ fields, actions }) => (
                <>
                  {fields}
                  <div className="mt-4 flex gap-2">{actions}</div>
                </>
              )}
            </UserForm>
          </Card>
        )}

        <Field label={t("search")}>
          <Input variant="bordered" value={search} onChange={(e) => handleSearch(e.target.value)} placeholder={t("searchPlaceholder")} />
        </Field>

        <Card variant="bordered" padding="md">
          {users.length === 0 ? (
            <EmptyState title={t("noUsers")} />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t("colUsername")}</TH>
                  <TH>{t("colEmail")}</TH>
                  <TH>{t("colVerified")}</TH>
                  <TH>{t("colCreated")}</TH>
                  <TH>{t("colActions")}</TH>
                </TR>
              </THead>
              <TBody>
                {users.map((user) => (
                  <TR key={user.id}>
                    <TD className="font-medium text-gray-900">{user.username}</TD>
                    <TD>{user.email}</TD>
                    <TD>
                      <IconButton
                        tone="muted"
                        shape="round"
                        icon={
                          user.emailVerified ? (
                            <CheckCircle2 size={18} className="text-green-500" />
                          ) : (
                            <Circle size={18} />
                          )
                        }
                        onClick={() => handleToggleVerified(user)}
                        loading={togglingId === user.id || isToggling}
                        aria-label={user.emailVerified ? t("markUnverified") : t("markVerified")}
                        title={user.emailVerified ? t("markUnverified") : t("markVerified")}
                      >
                        <span className="text-xs">{user.emailVerified ? t("yes") : t("no")}</span>
                      </IconButton>
                    </TD>
                    <TD className="text-gray-500">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </TD>
                    <TD>
                      {confirmingId === user.id ? (
                        <span className="flex items-center gap-2">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDelete(user.id)}
                            loading={isDeleting}
                          >
                            {isDeleting ? t("deleting") : t("confirmDelete")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmingId(null)}
                          >
                            {t("cancel")}
                          </Button>
                        </span>
                      ) : (
                        <span className="flex items-center gap-3">
                          <IconButton
                            tone="muted"
                            shape="round"
                            icon={<Pencil size={16} />}
                            onClick={() => setEditingUser(user)}
                            aria-label={t("editUser")}
                            title={t("editUser")}
                          />
                          <IconButton
                            tone="danger"
                            shape="round"
                            icon={<Trash2 size={16} />}
                            onClick={() => setConfirmingId(user.id)}
                            disabled={isSystemAdmin(user)}
                            aria-label={t("deleteUser")}
                            title={isSystemAdmin(user) ? t("cannotDeleteSystemAdmin") : t("deleteUser")}
                          />
                        </span>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>

        <p className="text-xs text-gray-400">{t("usersShown", { count: users.length })}</p>
      </div>

      <Modal open={!!editingUser} onClose={() => setEditingUser(null)} size="md">
        <Modal.Header>
          <Modal.Title>{t("editUser")}</Modal.Title>
          <Modal.CloseButton onClick={() => setEditingUser(null)} />
        </Modal.Header>
        <UserForm
          key={editingUser?.id ?? "none"}
          mode="edit"
          initialValues={
            editingUser
              ? { name: editingUser.name, email: editingUser.email, username: editingUser.username }
              : undefined
          }
          isUsernameLocked={editingUser ? isSystemAdmin(editingUser) : false}
          usernameHelperText={
            editingUser && isSystemAdmin(editingUser) ? t("systemAdminLocked") : undefined
          }
          submitLabel={t("saveChanges")}
          onSubmit={handleUpdate}
          onCancel={() => setEditingUser(null)}
        >
          {({ fields, actions }) => (
            <>
              <Modal.Body>{fields}</Modal.Body>
              <Modal.Footer>{actions}</Modal.Footer>
            </>
          )}
        </UserForm>
      </Modal>
    </>
  );
}
