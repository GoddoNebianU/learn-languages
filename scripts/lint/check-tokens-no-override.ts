/**
 * Design System token 覆盖校验器（bun run lint）。
 *
 * 校验 packages/design-system/src/tokens.css 不包含会破坏全站数值类心智模型的硬覆盖：
 *   1. 裸 `--spacing:` 声明——间距基准必须是 Tailwind 标准 4px（h-N = N×4px）。
 *      任何覆盖（如 --spacing: 0.1875rem = 3px 基准）都会静默缩放全部 spacing utility，
 *      导致 h-4/p-4 等不再是 4px 的整数倍。--spacing-xs..2xl 等具名 token 不受影响。
 *   2. `--text-(xs|sm|base|lg|xl):` 声明——硬覆盖文本字号（如 --text-xs: 0.6875rem）
 *      会让 text-* utility 偏离 Tailwind 默认字号体系，各 app 字号不再一致。
 *
 * 退出码：0 = 干净；1 = 至少一处违规。
 * 用法：bun run lint（仓库根目录运行）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const TOKENS_REL = path.join("packages", "design-system", "src", "tokens.css");
/** 裸 --spacing 声明（不带 -xxx 后缀）。 */
const SPACING_OVERRIDE_RE = /^\s*--spacing:\s*\S/;
/** 文本字号硬覆盖。 */
const TEXT_OVERRIDE_RE = /^\s*--text-(?:xs|sm|base|lg|xl):\s*\S/;

function main(): void {
  const abs = path.resolve(process.cwd(), TOKENS_REL);
  if (!fs.existsSync(abs)) {
    console.error(`FAIL: ${TOKENS_REL} 不存在，无法校验。`);
    process.exit(1);
  }

  const lines = fs.readFileSync(abs, "utf8").split(/\r?\n/);
  const violations: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (SPACING_OVERRIDE_RE.test(line)) {
      violations.push(
        `${TOKENS_REL}:${i + 1}: 裸 --spacing 覆盖（间距基准必须是 4px）: ${line.trim()}`,
      );
    } else if (TEXT_OVERRIDE_RE.test(line)) {
      violations.push(
        `${TOKENS_REL}:${i + 1}: --text-* 字号硬覆盖（须走 Tailwind 默认字号）: ${line.trim()}`,
      );
    }
  }

  if (violations.length > 0) {
    console.error(
      `FAIL: ${violations.length} 处 spacing/text token 覆盖违规：`,
    );
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  console.log(
    `PASS: ${TOKENS_REL} 无 --spacing/--text-* 覆盖，间距基准 = Tailwind 标准 4px。`,
  );
}

main();
