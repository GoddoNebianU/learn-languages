/** CLI flag 解析(最小实现:--key value / --bool)。 */

export interface ParsedArgs {
  flags: Map<string, string | true>;
  positionals: string[];
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const flags = new Map<string, string | true>();
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(key, next);
      i++;
    } else {
      flags.set(key, true);
    }
  }
  return { flags, positionals };
}

export function getFlag(
  flags: ParsedArgs["flags"],
  key: string,
  fallback = "",
): string {
  const v = flags.get(key);
  return typeof v === "string" && v ? v : fallback;
}

export function getNumFlag(
  flags: ParsedArgs["flags"],
  key: string,
  fallback: number,
): number {
  const v = getFlag(flags, key);
  if (!flags.has(key)) return fallback;
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new Error(`--${key} requires a positive integer`);
  return n;
}

export function hasFlag(flags: ParsedArgs["flags"], key: string): boolean {
  return flags.has(key);
}
