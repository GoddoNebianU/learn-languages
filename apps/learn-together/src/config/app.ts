/**
 * 应用级可调常量。
 *
 * Wave 5-6（房间、sync、cron sweep）的实时/presence 与打卡行为。集中在这里，
 * 使 server action、cron sweep 和任何客户端倒计时共享单一真源。值不可由用户
 * 配置；改值是一次 deploy。
 */

/** 当 `lastSeenAt` 比此值更旧时，成员关系视为离线（ms）。
 * 同时驱动 syncRoom 内的懒清理与 Cron sweep。 */
export const PRESENCE_TIMEOUT_MS = 60_000;

/** syncRoom 的客户端轮询间隔（ms）。3s 平衡新鲜度与 QPS。 */
export const SYNC_INTERVAL_MS = 3_000;

/** 未填打卡 slot 被自动评 0 前的宽限窗口（ms）。
 * 一个 `slotEnd` 早于 now - CHECKIN_WINDOW_MS 且无 CheckIn 行的 slot 会被
 * auto-0（在线用户在下一次 sync，离线用户经 Cron）。 */
export const CHECKIN_WINDOW_MS = 180_000;

/** 每个打卡 slot 的宽度（分钟）。slot 对齐到 :00/:30 边界。 */
export const SLOT_MINUTES = 30;

/** 单条聊天消息长度的硬上限（字符）。写入时强制。 */
export const MESSAGE_MAX_LEN = 5_000;

/** auto-0 兜底回看未填 slot 的最远范围（ms）。封顶每次 sync / 每次 cron tick
 * 的工作量；离线超过此时长的用户会丢失更旧 slot 的打卡覆盖。
 * 24h = 最坏 48 个 slot。 */
export const AUTOZERO_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** getActiveRooms（大厅初始渲染）返回的最大房间数。 */
export const ROOM_LIST_TAKE = 100;

/** searchRooms（大厅搜索框）返回的最大房间数。 */
export const ROOM_SEARCH_TAKE = 50;

/** 房间密码 hash 的 bcrypt cost factor（bcryptjs）。 */
export const ROOM_PASSWORD_ROUNDS = 10;
