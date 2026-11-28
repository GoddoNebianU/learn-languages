import { Hono } from "hono";
import type { Logger } from "@/lib/logger";
import { getActionHandler, isActionFailureError } from "./registry";

export interface ActionRoutesDeps {
  logger: Logger;
}

function normalizeActionResult(result: unknown): unknown {
  if (result !== null && typeof result === "object" && "success" in result) {
    const record = result as Record<string, unknown>;
    const { success, message, code, data, ...rest } = record;
    const extra = Object.keys(rest).length > 0 ? rest : undefined;
    return {
      success: Boolean(success),
      message: typeof message === "string" ? message : "",
      ...(typeof code === "string" ? { code } : {}),
      ...(data !== undefined ? { data } : extra ? { data: extra } : {}),
    };
  }
  return {
    success: true,
    message: "ok",
    ...(result !== undefined ? { data: result } : {}),
  };
}

/** `POST /api/lang/actions/:name`。未知名称 → 404；预期错误 → `{success:false}`。 */
export function createActionRoutes({ logger }: ActionRoutesDeps) {
  const app = new Hono();

  app.post("/:name", async (c) => {
    const name = c.req.param("name");
    const handler = getActionHandler(name);
    if (!handler) {
      return c.json({ error: `Unknown action: ${name}` }, 404);
    }

    const body = await c.req.json().catch(() => null);
    try {
      const result = await handler(body);
      return c.json(normalizeActionResult(result));
    } catch (error) {
      if (isActionFailureError(error)) {
        const code =
          "code" in error && typeof error.code === "string"
            ? error.code
            : undefined;
        return c.json({ success: false, message: error.message, code });
      }
      logger.error("action failed", {
        action: name,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  });

  return app;
}
