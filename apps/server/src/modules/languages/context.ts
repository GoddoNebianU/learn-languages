import { createMiddleware } from "hono/factory";
import type { AppVariables } from "@/types";
import {
  getRequestContext,
  resolveRequestIp,
  runWithRequestContext,
} from "../auth/request-context";
import type { LanguagesRoutesDeps } from "./routes";

export function getCurrentUserId() {
  return getRequestContext()?.userId ?? null;
}

export function languageContextMiddleware({
  auth,
  ai,
}: Pick<LanguagesRoutesDeps, "auth" | "ai">) {
  return createMiddleware<{ Variables: AppVariables }>((c, next) => {
    const headers = c.req.raw.headers;
    return runWithRequestContext(
      {
        userId: c.get("userId"),
        headers,
        ip: resolveRequestIp(headers),
        userAgent: headers.get("user-agent"),
        auth,
        ai,
      },
      next,
    );
  });
}
