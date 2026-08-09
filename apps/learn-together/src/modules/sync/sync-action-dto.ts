import z from "zod";
import { generateValidator } from "@/utils/validate";
import { MESSAGE_MAX_LEN } from "@/config/app";
import type { CheckInDue, RepoChatMessageSummary, RepoPresenceUser } from "./sync-repository-dto";

const roomIdSchema = z.string().min(1);

// ── syncRoom ─────────────────────────────────────────────────────────────────
const schemaActionInputSyncRoom = z.object({
  roomId: roomIdSchema,
  lastMessageId: z.string().min(1).nullable().optional(),
});
export type ActionInputSyncRoom = z.infer<typeof schemaActionInputSyncRoom>;
export const validateActionInputSyncRoom = generateValidator(schemaActionInputSyncRoom);

export type ActionOutputSyncRoom = {
  success: boolean;
  message: string;
  /** 为 true 时客户端必须退出到大厅；其他字段缺省。 */
  roomDissolved: boolean;
  presence?: RepoPresenceUser[];
  messages?: RepoChatMessageSummary[];
  checkInDue?: CheckInDue;
  /** sync 时的服务端墙上时钟 —— 客户端倒计时的权威时间参考
   *（依 Metis#6：永远不信客户端时钟）。 */
  serverTime?: Date;
};

// ── sendMessage ──────────────────────────────────────────────────────────────
const schemaActionInputSendMessage = z.object({
  roomId: roomIdSchema,
  /** 1..MESSAGE_MAX_LEN 字符。空/空白由 service 拒绝。 */
  content: z.string().min(1).max(MESSAGE_MAX_LEN),
});
export type ActionInputSendMessage = z.infer<typeof schemaActionInputSendMessage>;
export const validateActionInputSendMessage = generateValidator(schemaActionInputSendMessage);

export type ActionOutputSendMessage = {
  success: boolean;
  message: string;
  messageId?: string;
};
