/**
 * 生成脚本共享的 CLI 参数解析。
 *
 * 用法：
 *   const args = parseArgv(process.argv.slice(2));
 *   const lang = args.get("lang");                       // --lang <value>
 *   const count = parseInt(args.get("count", "10"), 10); // 带默认值
 *   const force = args.has("force");                     // 布尔标志
 */
export interface ParsedArgs {
  /** `--key` 的值（argv 中的下一项），若不存在 / 无值则用 fallback。 */
  get(key: string, fallback?: string): string;
  /** 当 `--flag` 存在时为 true。 */
  has(flag: string): boolean;
  /** 传入的原始 argv 切片。 */
  raw: string[];
}

export function parseArgv(argv: string[]): ParsedArgs {
  return {
    raw: argv,
    get: (key, fallback = "") => {
      const i = argv.indexOf(`--${key}`);
      return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
    },
    has: (flag) => argv.includes(`--${flag}`),
  };
}
