"use client";
/* ==========================================================================
 * auth-form-shell.tsx — 带已翻译标题的居中列
 *
 * 纯布局——无 auth 逻辑、无 i18n（标题由消费端 auth 页面传入时已翻译好）。
 * 供 login / signup / forgot-password / reset-password / logout 页面使用。
 *
 * 居中契约：根元素自带 mx-auto（与 design-system Container 同款惯用法），
 * 在 PageLayout centered-card 的 max-w-2xl 列内水平居中；垂直居中由
 * PageLayout 的 items-center 负责。
 *
 * 从 learn-everything 的 `src/components/AuthFormShell.tsx` 与
 * learn-languages 的 `src/components/ui/AuthFormShell.tsx` 抽取而来，两者
 * 几乎相同（仅 `w-full` class 有差异；下方的版本包含它——当父级已约束宽度时
 * 无副作用）。
 * ========================================================================== */
import type { ReactNode } from "react";
import { VStack } from "@goddonebianu/design-system/stack";

export interface AuthFormShellProps {
  title: string;
  children: ReactNode;
}

export function AuthFormShell({ title, children }: AuthFormShellProps) {
  return (
    <div className="mx-auto w-full max-w-sm">
      <VStack gap={4} align="center" justify="center">
        <h1 className="w-full text-center text-3xl font-bold text-foreground">
          {title}
        </h1>
        {children}
      </VStack>
    </div>
  );
}
