/**
 * 默认主题双真源同步校验器（bun run lint）。
 *
 * 默认主题的色阶存在两份真源：
 *   1. packages/design-system/src/tokens.css 的 :root —— ThemeProvider
 *      水合前的预渲染默认，漂移会导致首屏闪色；
 *   2. packages/design-system/src/themes.json 中 DEFAULT_THEME 指向的预设 ——
 *      运行时切换主题的数据源。
 *
 * CSS 与 JSON 无法共用定义，本脚本强制两份逐档一致，并校验 :root 的
 * --primary / --ring / --border-focus 等于 500 色阶。
 *
 * 退出码：0 = 一致；1 = 存在漂移或结构缺失。
 * 用法：bun run lint（仓库根目录运行）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const DS_SRC = path.join("packages", "design-system", "src");
const SHADES = [
  "50",
  "100",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "900",
  "950",
] as const;

function fail(message: string): never {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function main(): void {
  const presetsPath = path.resolve(process.cwd(), DS_SRC, "themes.json");
  const presetsTsPath = path.resolve(process.cwd(), DS_SRC, "theme-presets.ts");
  const tokensPath = path.resolve(process.cwd(), DS_SRC, "tokens.css");

  for (const abs of [presetsPath, presetsTsPath, tokensPath]) {
    if (!fs.existsSync(abs)) {
      fail(`${path.relative(process.cwd(), abs)} 不存在，无法校验。`);
    }
  }

  const presets: unknown = JSON.parse(fs.readFileSync(presetsPath, "utf8"));
  if (!Array.isArray(presets)) fail("themes.json 顶层必须是数组。");

  const presetsTs = fs.readFileSync(presetsTsPath, "utf8");
  const defaultMatch = presetsTs.match(/DEFAULT_THEME = "([^"]+)"/);
  if (!defaultMatch?.[1])
    fail("theme-presets.ts 中找不到 DEFAULT_THEME 字符串常量。");
  const defaultId = defaultMatch[1];

  const preset = (
    presets as Array<{ id?: string; colors?: Record<string, string> }>
  ).find((p) => p.id === defaultId);
  if (!preset?.colors)
    fail(`themes.json 中不存在 DEFAULT_THEME "${defaultId}" 的预设。`);

  const tokensCss = fs.readFileSync(tokensPath, "utf8");
  const diffs: string[] = [];

  for (const shade of SHADES) {
    const expected = preset.colors[shade]?.toLowerCase();
    const cssMatch = tokensCss.match(
      new RegExp(String.raw`^\s*--primary-${shade}:\s*(#[0-9a-fA-F]+);`, "m"),
    );
    const actual = cssMatch?.[1]?.toLowerCase();
    if (!actual) {
      diffs.push(`tokens.css :root 缺少 --primary-${shade} 声明`);
    } else if (actual !== expected) {
      diffs.push(
        `--primary-${shade}: tokens.css ${actual} ≠ themes.json "${defaultId}" ${expected}`,
      );
    }
  }

  const shade500 = preset.colors["500"]?.toLowerCase();
  for (const token of ["--primary", "--ring", "--border-focus"]) {
    const match = tokensCss.match(
      new RegExp(String.raw`^\s*${token}:\s*(#[0-9a-fA-F]+);`, "m"),
    );
    const actual = match?.[1]?.toLowerCase();
    if (!actual) {
      diffs.push(`tokens.css :root 缺少 ${token} 声明`);
    } else if (actual !== shade500) {
      diffs.push(`${token}: tokens.css ${actual} ≠ 500 色阶 ${shade500}`);
    }
  }

  if (diffs.length > 0) {
    console.error(`FAIL: ${diffs.length} 处默认主题双真源漂移：`);
    for (const diff of diffs) console.error(`  - ${diff}`);
    process.exit(1);
  }
  console.log(
    `PASS: :root 默认主题与 themes.json "${defaultId}" 预设逐档一致。`,
  );
}

main();
