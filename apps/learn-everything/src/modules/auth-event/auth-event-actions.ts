/**
 * AuthEvent 动作标识符，由 better-auth databaseHooks 写入。
 *
 * 采用大写的「命名空间-动词」形式，使记录在
 * auth.authevent 表中易于 grep。无运行时副作用（无 "use server"），因此
 * 可同时被 server 与 client 模块导入。
 */
export const AUTH_EVENT_ACTIONS = {
  SIGNUP: "AUTH.SIGNUP",
  LOGIN: "AUTH.LOGIN",
  LOGIN_FAILED: "AUTH.LOGIN_FAILED",
  LOGOUT: "AUTH.LOGOUT",
  PASSWORD_RESET_REQUEST: "AUTH.PASSWORD_RESET_REQUEST",
  EMAIL_VERIFY_SEND: "AUTH.EMAIL_VERIFY_SEND",
} as const;
