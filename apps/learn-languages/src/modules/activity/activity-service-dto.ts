/** {@link ../activity-service.logActivity} 的参数。 */
export interface LogActivityParams {
  userId: string | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  metadata?: Record<string, unknown>;
  /** 覆盖从请求推导出的 IP（如 better-auth 已在 session 上捕获）。 */
  ip?: string | null;
  /** 覆盖从请求推导出的 user-agent。 */
  userAgent?: string | null;
}
