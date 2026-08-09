"use server";

import { requireUserId } from "@/modules/shared/action-utils";
import { withActionErrorHandling } from "@/lib/action-result";
import { serviceSubmitCheckIn } from "./checkin-service";
import {
  validateActionInputSubmitCheckIn,
  type ActionOutputSubmitCheckIn,
} from "./checkin-action-dto";

/**
 * 提交用户填写的打卡自评（T23）。仅成员可用；窗口 + presence + schedule +
 * rating/note 守卫在 service 里。经 @@unique[roomId, userId, slotStart]（P2002
 * catch）实现幂等，使并发 auto-0（T21 sync/Cron）或客户端双击提交对败方是
 * no-op（Metis#6）。
 *
 * 调用者必须在该 slot 期间在场（服务端成员区间检查）—— 资格判定永远不信客户端
 * 时钟。
 */
export async function submitCheckIn(input: unknown): Promise<ActionOutputSubmitCheckIn> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSubmitCheckIn(input);
    return serviceSubmitCheckIn({
      roomId: validated.roomId,
      userId,
      slotStart: validated.slotStart,
      slotEnd: validated.slotEnd,
      rating: validated.rating,
      note: validated.note ?? null,
    });
  }, "Failed to submit check-in");
}
