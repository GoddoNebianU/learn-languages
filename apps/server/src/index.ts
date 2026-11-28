import { createApp } from "@/app";
import { loadEnv } from "@/env";
import { createLogger } from "@/lib/logger";
import { disconnectAuthPrisma } from "@/modules/auth/db";
import { disconnectAiPrisma } from "@/modules/ai/db";
import { disconnectLanguagesPrisma } from "@/modules/languages/db";

const env = loadEnv();

const logger = createLogger({
  name: "server",
  level: env.LOG_LEVEL,
  fields: { environment: env.NODE_ENV },
});

const app = createApp({ env, logger });

const server = Bun.serve({
  port: env.PORT,
  hostname: "0.0.0.0",
  fetch: app.fetch,
  maxRequestBodySize: 16 * 1024 * 1024,
});

logger.info("server listening", {
  hostname: server.hostname,
  port: server.port,
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("server shutting down", { signal });

  const forceExit = setTimeout(() => {
    logger.error("graceful shutdown timed out");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.stop(true);
  await Promise.allSettled([
    disconnectAuthPrisma(),
    disconnectAiPrisma(),
    disconnectLanguagesPrisma(),
  ]);
  clearTimeout(forceExit);
  logger.info("server stopped");
  process.exit(0);
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("unhandledRejection", (reason) => {
  logger.error("unhandled promise rejection", {
    error: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});
