export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface Logger {
  debug(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
  child(fields: Record<string, unknown>): Logger;
}

function write(
  level: LogLevel,
  name: string,
  message: string,
  fields?: Record<string, unknown>,
) {
  const record = {
    time: new Date().toISOString(),
    level,
    name,
    message,
    ...fields,
  };
  const line = JSON.stringify(record);
  if (level === "error" || level === "warn") {
    process.stderr.write(line + "\n");
  } else {
    process.stdout.write(line + "\n");
  }
}

/**
 * 零依赖结构化日志。生产输出 JSON 行；由容器日志采集消费。
 * 需要文件/传输层时再换 pino，但不要把 winston 带回来。
 */
export function createLogger(options: {
  name: string;
  level?: LogLevel;
  fields?: Record<string, unknown>;
}): Logger {
  const level = options.level ?? "info";
  const baseFields = options.fields ?? {};
  const threshold = LEVEL_ORDER[level];

  function emit(
    entryLevel: LogLevel,
    message: string,
    fields?: Record<string, unknown>,
  ): void {
    if (LEVEL_ORDER[entryLevel] < threshold) return;
    write(entryLevel, options.name, message, { ...baseFields, ...fields });
  }

  return {
    debug: (message, fields) => emit("debug", message, fields),
    info: (message, fields) => emit("info", message, fields),
    warn: (message, fields) => emit("warn", message, fields),
    error: (message, fields) => emit("error", message, fields),
    child: (fields) =>
      createLogger({
        name: options.name,
        level,
        fields: { ...baseFields, ...fields },
      }),
  };
}
