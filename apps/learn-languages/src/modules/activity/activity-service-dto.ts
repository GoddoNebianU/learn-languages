/** Parameters for {@link ../activity-service.logActivity}. */
export interface LogActivityParams {
  userId: string | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  metadata?: Record<string, unknown>;
  /** Override the request-derived IP (e.g. better-auth already captures it on sessions). */
  ip?: string | null;
  /** Override the request-derived user-agent. */
  userAgent?: string | null;
}
