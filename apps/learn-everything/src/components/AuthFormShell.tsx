"use client";

/**
 * 来自 `@lernu/shared-business` 的再导出。共享版本与
 * 此前的本地定义逐字节相同（唯一的差异是一个 `w-full` class，共享
 * 版本采纳了它——当父级已约束宽度时无害）。
 *
 * 保留为再导出而非删除该文件，是为了让 (auth) 路由组中许多现有的
 * `import { AuthFormShell } from "@/components/AuthFormShell"` 引用点
 * 继续正常工作。
 */
export { AuthFormShell } from "@lernu/shared-business/auth-form-shell";
export type { AuthFormShellProps } from "@lernu/shared-business/auth-form-shell";
