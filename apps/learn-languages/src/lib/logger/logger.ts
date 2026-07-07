import winston from "winston";
import { devTransport, prodConsoleTransport, getFileTransport } from "./transports";
import { serverEnv } from "@/lib/env";

const isDev = serverEnv.NODE_ENV !== "production";

const logLevel = process.env.LOG_LEVEL ?? (isDev ? "debug" : "info");

const transportsList: winston.transport[] = isDev
  ? [devTransport]
  : [prodConsoleTransport, getFileTransport()];

export const logger = winston.createLogger({
  level: logLevel,
  transports: transportsList,
});
