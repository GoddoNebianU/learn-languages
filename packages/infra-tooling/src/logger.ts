import winston from "winston";
import { transports, format } from "winston";
import fs from "node:fs";
import path from "node:path";

/**
 * 共享 winston logger 单一真源。
 *
 * 曾是 learn-everything / learn-languages / learn-together 各自复制的
 * src/lib/logger/{logger,transports}.ts（一份已漂移到 serverEnv.NODE_ENV）。
 * 这里统一为 process.env.NODE_ENV，行为与多数副本一致。
 *
 * - dev：带颜色的自定义格式输出到 console。
 * - prod：JSON 输出到 console + 可选文件（LOG_FILE_DIR，默认 <cwd>/logs/app.log，
 *   maxsize 10MB / maxFiles 5，创建失败静默降级为仅 console）。
 */

const { combine, timestamp, printf, colorize, json } = format;

const customFormat = printf(({ level, message, timestamp, ...metadata }) => {
  const cleanMeta = Object.fromEntries(
    Object.entries(metadata).filter(([key]) => typeof key === "string"),
  );
  const metaStr = Object.keys(cleanMeta).length
    ? JSON.stringify(cleanMeta)
    : "";
  return `${timestamp} [${level}]: ${message} ${metaStr}`;
});

export const devTransport = new transports.Console({
  format: combine(
    colorize(),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    customFormat,
  ),
});

export const prodConsoleTransport = new transports.Console({
  format: combine(timestamp(), json()),
});

function createFileTransport(): transports.FileTransportInstance | null {
  try {
    const logDir = process.env.LOG_FILE_DIR || path.join(process.cwd(), "logs");
    fs.mkdirSync(logDir, { recursive: true });
    return new transports.File({
      filename: path.join(logDir, "app.log"),
      format: combine(timestamp(), json()),
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    });
  } catch {
    return null;
  }
}

let _fileTransport: transports.FileTransportInstance | null | undefined;

export function getFileTransport(): transports.FileTransportInstance | null {
  if (_fileTransport === undefined) {
    _fileTransport = createFileTransport();
  }
  return _fileTransport;
}

const isDev = process.env.NODE_ENV !== "production";

const logLevel = process.env.LOG_LEVEL ?? (isDev ? "debug" : "info");

function buildTransports(): winston.transport[] {
  if (isDev) return [devTransport];
  const list: winston.transport[] = [prodConsoleTransport];
  const fileTransport = getFileTransport();
  if (fileTransport) list.push(fileTransport);
  return list;
}

export const logger = winston.createLogger({
  level: logLevel,
  transports: buildTransports(),
});

export interface Logger {
  debug: (message: string, meta?: object) => void;
  info: (message: string, meta?: object) => void;
  warn: (message: string, meta?: object) => void;
  error: (message: string, meta?: object) => void;
}

/** 带 context 前缀的命名 logger（如 createLogger("auth-mode")）。 */
export function createLogger(context: string): Logger {
  return {
    debug: (message: string, meta?: object) =>
      logger.debug(`[${context}] ${message}`, meta),
    info: (message: string, meta?: object) =>
      logger.info(`[${context}] ${message}`, meta),
    warn: (message: string, meta?: object) =>
      logger.warn(`[${context}] ${message}`, meta),
    error: (message: string, meta?: object) =>
      logger.error(`[${context}] ${message}`, meta),
  };
}
