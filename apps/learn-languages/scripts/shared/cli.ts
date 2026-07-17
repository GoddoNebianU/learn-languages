/**
 * Shared CLI argument parsing for generation scripts.
 *
 * Usage:
 *   const args = parseArgv(process.argv.slice(2));
 *   const lang = args.get("lang");                       // --lang <value>
 *   const count = parseInt(args.get("count", "10"), 10); // with default
 *   const force = args.has("force");                     // boolean flag
 */
export interface ParsedArgs {
  /** Value of `--key` (next argv entry), or fallback if absent / no value. */
  get(key: string, fallback?: string): string;
  /** True when `--flag` is present. */
  has(flag: string): boolean;
  /** The raw argv slice passed in. */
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
