import { Hono } from "hono";
import type { Logger } from "@/lib/logger";
import { getActionHandler, isActionFailureError } from "./registry";

export interface ActionRoutesDeps {
  logger: Logger;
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
      return c.json(result);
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
