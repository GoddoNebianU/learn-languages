// @public
"use server";

import { withActionErrorHandling } from "@/lib/action-result";
import { validate } from "@/utils/validate";
import {
  schemaActionInputForgotPassword,
  type ActionInputForgotPassword,
  type ActionOutputForgotPassword,
} from "./forgot-password-action-dto";
import { serviceRequestPasswordReset } from "./forgot-password-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";

// @public
export async function actionRequestPasswordReset(
  input: unknown
): Promise<ActionOutputForgotPassword> {
  return withActionErrorHandling(
    async () => {
      const dto = validate(input, schemaActionInputForgotPassword) as ActionInputForgotPassword;

      const result = await serviceRequestPasswordReset({ email: dto.email });
      if (result.success) {
        await logActivity({
          userId: null,
          action: ACTIVITY_ACTIONS.AUTH.PASSWORD_RESET_REQUEST,
          entityType: "user",
          metadata: { email: dto.email },
        });
      }
      return result;
    },
    "Password reset request failed",
    "发送重置邮件失败，请稍后重试",
  );
}
