import { auth } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { getTranslations } from "next-intl/server";
import { repoFindUserByEmail } from "./forgot-password-repository";
import type {
  ServiceInputRequestPasswordReset,
  ServiceOutputRequestPasswordReset,
} from "./forgot-password-service-dto";

const log = createLogger("forgot-password-service");

export async function serviceRequestPasswordReset(
  dto: ServiceInputRequestPasswordReset
): Promise<ServiceOutputRequestPasswordReset> {
  log.info("Processing password reset request", { email: dto.email });

  const user = await repoFindUserByEmail({ email: dto.email });

  if (user) {
    await auth.api.requestPasswordReset({
      body: {
        email: dto.email,
        redirectTo: "/reset-password",
      },
    });
  }

  const t = await getTranslations("auth.forgotPassword");

  return {
    success: true,
    message: t("successMessage"),
  };
}
