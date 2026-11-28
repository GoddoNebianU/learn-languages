import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { aiRoutes } from "./routes/index";
import { authMiddleware } from "./lib/auth";
import { createLogger } from "@/lib/logger";
import { serverEnv } from "./env";

const log = createLogger("learn-ai");

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, service: "learn-ai" }));

app.use("/api/ai/*", authMiddleware);
app.route("/api/ai", aiRoutes);

const port = serverEnv.PORT;
serve({ fetch: app.fetch, port }, (info) => {
  log.info(`learn-ai listening on :${info.port}`);
});
