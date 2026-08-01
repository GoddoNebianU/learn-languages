/**
 * Application-wide tunable constants.
 *
 * Realtime/presence and check-in behaviour for Wave 5-6 (rooms, sync, cron
 * sweep). Centralized here so server actions, the cron sweep, and any client
 * countdowns share a single source of truth. Values are not user-configurable;
 * changing them is a deploy.
 */

/** A membership is considered offline once `lastSeenAt` is older than this
 * (ms). Drives both the lazy sweep inside syncRoom and the Cron sweep. */
export const PRESENCE_TIMEOUT_MS = 60_000;

/** Client poll interval for syncRoom (ms). 3s balances freshness vs QPS. */
export const SYNC_INTERVAL_MS = 3_000;

/** Grace window before an unfilled check-in slot is auto-scored 0 (ms).
 * A slot whose `slotEnd` is older than now - CHECKIN_WINDOW_MS and has no
 * CheckIn row gets an auto-0 (online users on next sync, offline via Cron). */
export const CHECKIN_WINDOW_MS = 180_000;

/** Width of each check-in slot (minutes). Slots align to :00/:30 boundaries. */
export const SLOT_MINUTES = 30;

/** Hard cap on a single chat message length (characters). Enforced on write. */
export const MESSAGE_MAX_LEN = 5_000;

/** How far back the auto-0 fallback will look for unfilled slots (ms). Caps
 * per-sync / per-cron-tick work; a user offline for longer than this loses
 * check-in coverage for the older slots. 24h = 48 slots worst case. */
export const AUTOZERO_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** Max rooms returned by getActiveRooms (lobby initial render). */
export const ROOM_LIST_TAKE = 100;

/** Max rooms returned by searchRooms (lobby search box). */
export const ROOM_SEARCH_TAKE = 50;

/** bcrypt cost factor for room password hashing (bcryptjs). */
export const ROOM_PASSWORD_ROUNDS = 10;
