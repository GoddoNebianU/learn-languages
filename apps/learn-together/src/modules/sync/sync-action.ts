"use server";

import { requireUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import { serviceSyncRoom, serviceSendMessage } from "./sync-service";
import {
  validateActionInputSyncRoom,
  validateActionInputSendMessage,
  type ActionOutputSyncRoom,
  type ActionOutputSendMessage,
} from "./sync-action-dto";

/**
 * 实时 sync。~3s 轮询驱动 presence/聊天/心跳/打卡/解散。server-action 的
 * auth + 成员 + dissolvedAt 守卫在 service 里。
 *
 * "已解散"和"本次 sync 解散了它"都返回 `roomDissolved: true` —— 客户端把两者
 * 都当作"退出到大厅"。
 */
export async function syncRoom(input: unknown): Promise<ActionOutputSyncRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return { ...UNAUTHORIZED_RESULT, roomDissolved: false };
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSyncRoom(input);
    return serviceSyncRoom({
      roomId: validated.roomId,
      userId: auth,
      lastMessageId: validated.lastMessageId ?? null,
    });
  }, "Failed to sync room");
}

/**
 * 发送聊天消息。仅成员可用，内容长度上限 MESSAGE_MAX_LEN（Metis#8 —— 反滥用；
 * "无限消息"指无限条数，不是单条无限长）。
 */
export async function sendMessage(input: unknown): Promise<ActionOutputSendMessage> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSendMessage(input);
    return serviceSendMessage({
      roomId: validated.roomId,
      userId: auth,
      content: validated.content,
    });
  }, "Failed to send message");
}
