import type { AuthInstance } from "@/modules/auth/auth";
import { AppError } from "@/lib/errors";

let instance: AuthInstance | null = null;

/** lang host 已创建共享 better-auth 实例；在此注入供账号注销等操作使用。 */
export function configureLanguagesAuth(auth: AuthInstance): void {
  instance = auth;
}

export function getLanguagesAuth(): AuthInstance {
  if (!instance) {
    throw new AppError("SERVICE_UNAVAILABLE", "Auth is not configured");
  }
  return instance;
}
