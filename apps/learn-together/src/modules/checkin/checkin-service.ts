import { createLogger } from "@/lib/logger";
import { ExpectedError } from "@/lib/errors";
import { CHECKIN_WINDOW_MS, SLOT_MINUTES } from "@/config/app";
import {
  enumerateSlots,
  isUserPresentDuringSlot,
  parseSchedule,
} from "@/modules/sync/sync-service-dto";
import {
  isNoteFilled,
  isValidRating,
  isWithinCheckInWindow,
  normalizeNote,
  type ServiceInputSubmitCheckIn,
  type ServiceOutputSubmitCheckIn,
} from "./checkin-service-dto";
import {
  repoCreateCheckIn,
  repoGetCallerOpenMembershipForCheckIn,
  repoGetRoomForCheckIn,
} from "./checkin-repository";

const log = createLogger("checkin-service");

/** 当且仅当 `slot` 是（解析后的）schedule 的 30 分钟子窗口之一时为 true。
 * 复用 sync 的规范 slot 枚举器（parseSchedule + enumerateSlots），使"什么是
 * 合法 slot？"有单一真源 —— 不改 sync 模块（只 import 它的纯 helper）。防范
 * 伪造的 slotStart/slotEnd 对，否则它们会通过窗口 + presence 检查。 */
function slotMatchesSchedule(slot: { start: Date; end: Date }, schedule: unknown): boolean {
  const parsed = parseSchedule(schedule);
  if (parsed.length === 0) return false;
  const candidates = enumerateSlots(parsed, slot.start.getTime(), slot.end.getTime(), SLOT_MINUTES);
  return candidates.some(
    (s) => s.start.getTime() === slot.start.getTime() && s.end.getTime() === slot.end.getTime()
  );
}

/**
 * 提交用户填写的打卡（T23）。每个基于时间的检查都服务端权威（Metis#6 —— 永远
 * 不信客户端时钟）：
 *
 *   1. rating 范围 + rating>0 时 note 必填（纯 helper，已测）
 *   2. 窗口：slotEnd 在 (now − CHECKIN_WINDOW_MS, now]（服务端 `now`）
 *   3. 房间存在 + 未解散
 *   4. 调用者是当前 OPEN 成员
 *   5. 调用者在该 slot 期间在场（成员区间重叠）
 *   6. slot 确实是房间 schedule 的 30 分钟子窗口之一
 *   7. 幂等创建（P2002 catch 处理并发 auto-0 / 双击提交）
 *
 * rating/note/window 守卫是纯的（checkin-service-dto，已单测）；
 * room/membership/schedule 守卫是有状态的，在这里。
 */
export async function serviceSubmitCheckIn(
  input: ServiceInputSubmitCheckIn
): Promise<ServiceOutputSubmitCheckIn> {
  const now = new Date();

  // (1) Rating + note（纯）。
  if (!isValidRating(input.rating)) {
    throw new ExpectedError("Rating must be an integer between 0 and 5");
  }
  if (!isNoteFilled(input.rating, input.note)) {
    throw new ExpectedError("Please briefly describe what you learned");
  }
  // (2) 窗口 —— 服务端权威。
  if (!isWithinCheckInWindow(input.slotEnd, now, CHECKIN_WINDOW_MS)) {
    throw new ExpectedError("The check-in window has closed");
  }

  // (3) 房间存在 + 未解散。
  const room = await repoGetRoomForCheckIn({ roomId: input.roomId });
  if (!room || room.dissolvedAt !== null) {
    throw new ExpectedError("Room not found or dissolved");
  }

  // (4) 成员守卫 —— 调用者必须是当前 open 成员。
  const membership = await repoGetCallerOpenMembershipForCheckIn({
    roomId: input.roomId,
    userId: input.userId,
  });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  // (5) Presence 守卫 —— 调用者在本 slot 期间在场（区间重叠）。客户端无法伪造
  // 这个：它依赖服务端存储的成员区间，而非客户端时钟。
  if (!isUserPresentDuringSlot(membership, { start: input.slotStart, end: input.slotEnd })) {
    throw new ExpectedError("You were not present during this slot");
  }

  // (6) Schedule 守卫 —— slot 是房间 schedule 的真实 30 分钟子窗口
  //（防范伪造的 slotStart/slotEnd）。
  if (!slotMatchesSchedule({ start: input.slotStart, end: input.slotEnd }, room.schedule)) {
    throw new ExpectedError("This slot is not part of the room schedule");
  }

  // (7) 幂等创建。
  const note = normalizeNote(input.note);
  const { created } = await repoCreateCheckIn({
    roomId: input.roomId,
    userId: input.userId,
    slotStart: input.slotStart,
    slotEnd: input.slotEnd,
    rating: input.rating,
    note,
  });

  log.info("Check-in submitted", {
    roomId: input.roomId,
    userId: input.userId,
    slotStart: input.slotStart,
    rating: input.rating,
    created,
  });

  return { success: true, message: "Check-in submitted" };
}
