import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";

// @public
/**
 * 审计日志使用的集中化 activity-action 标识符。
 *
 * 格式：`<namespace>.<verb>`，使记录易于 grep 和过滤。本文件保持无运行时副作用
 * （不含 "use server"），以便能从服务端和客户端模块同时 import。
 */
export const ACTIVITY_ACTIONS = {
  AUTH: {
    LOGIN: "auth.login",
    LOGIN_FAILED: "auth.login_failed",
    SIGNUP: "auth.signup",
    LOGOUT: "auth.logout",
    DELETE_ACCOUNT: "auth.delete_account",
    PROFILE_UPDATE: "auth.profile_update",
    PASSWORD_RESET_REQUEST: "auth.password_reset_request",
    EMAIL_VERIFY_SEND: "auth.email_verify_send",
  },
  DECK: {
    CREATE: "deck.create",
    UPDATE: "deck.update",
    DELETE: "deck.delete",
    FAVORITE_TOGGLE: "deck.favorite_toggle",
    REORDER: "deck.reorder",
  },
  COURSE: {
    ENROLL: "course.enroll",
    UNENROLL: "course.unenroll",
  },
  CARD: {
    CREATE: "card.create",
    UPDATE: "card.update",
    DELETE: "card.delete",
    REORDER: "card.reorder",
  },
  DICTIONARY: {
    LOOKUP: AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP,
  },
  EXPLAIN: {
    TEXT: AI_ACTIVITY_ACTIONS.EXPLAIN_TEXT,
  },
  TRANSLATOR: {
    TRANSLATE: AI_ACTIVITY_ACTIONS.TRANSLATE,
    GEN_IPA: AI_ACTIVITY_ACTIONS.GEN_IPA,
    GEN_LANGUAGE: AI_ACTIVITY_ACTIONS.GEN_LANGUAGE,
  },
  READING: {
    READ: "reading.read",
  },
  FOLLOW: {
    CREATE: "follow.create",
    DELETE: "follow.delete",
  },
  TTS: {
    SYNTHESIZE: AI_ACTIVITY_ACTIONS.TTS_SYNTHESIZE,
  },
  ADMIN: {
    LOGIN: "admin.login",
    LOGIN_FAILED: "admin.login_failed",
    LOGOUT: "admin.logout",
    CONFIG_UPDATE: "admin.config_update",
    USER_CREATE: "admin.user_create",
    USER_UPDATE: "admin.user_update",
    USER_DELETE: "admin.user_delete",
  },
} as const;
