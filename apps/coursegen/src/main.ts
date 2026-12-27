#!/usr/bin/env bun
/**
 * coursegen —— language course generation CLI.
 * 用法:coursegen <command> [flags];coursegen --help 查看命令清单。
 */
import { parseArgs } from "./cli/args";
import { commands, UserError } from "./cli/commands";
import { APP_VERSION } from "./context";

const HELP = `coursegen ${APP_VERSION} — language course generation pipeline

用法: coursegen <command> [flags]

命令:
${commands.map((c) => `  ${c.name.padEnd(14)} ${c.summary}\n    ${c.usage}`).join("\n")}

全局 flag:
  --workspace <dir>   工作区根目录(默认 $COURSEGEN_WORKSPACE 或仓库根目录)
  --help / --version

环境变量:
  DEEPSEEK_API_KEY     LLM calls (required for generation commands)
  OPENROUTER_API_KEY   illustration generation (required for illustrations)
`;

function main(): void {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    console.log(HELP);
    return;
  }
  // --version 仅作为首参数时是全局 flag——pack 的 --version <semver> 是命令级
  // flag,不能被全局短路吞掉(argv.includes 会误伤)。
  if (argv[0] === "--version" || argv[0] === "-v") {
    console.log(APP_VERSION);
    return;
  }

  const [name, ...rest] = argv;
  const command = commands.find((c) => c.name === name);
  if (!command) {
    console.error(`Unknown command: ${name}\n`);
    console.log(HELP);
    process.exitCode = 1;
    return;
  }

  const args = parseArgs(rest);
  command.run(args).catch((err) => {
    if (err instanceof UserError) {
      console.error(`Error: ${err.message}`);
    } else {
      console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    }
    process.exitCode = 1;
  });
}

main();
