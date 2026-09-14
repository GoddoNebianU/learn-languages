/**
 * dev hostname 白名单守卫（根 `pnpm lint` 链尾执行；规范见根 AGENTS.md
 * 「dev hostname 白名单铁律」）。
 *
 * 每个 Next app 的 next.config.ts `allowedDevOrigins` 必须同时含
 * `dev.lernu.cc` 与 `*.dev.lernu.cc`——缺失的 hostname 会被 Next dev
 * 拒绝 HMR websocket 并静默挂起 hydration（页面渲染正常但零交互）。
 */
import * as fs from "node:fs";
import * as path from "node:path";

const ROOT = process.cwd();

const NEXT_APPS = [
  "learn-everything",
  "learn-languages",
  "learn-music",
  "learn-sciences",
  "learn-together",
] as const;

const REQUIRED_HOSTS = ["dev.lernu.cc", "*.dev.lernu.cc"] as const;

const fails: string[] = [];
for (const app of NEXT_APPS) {
  const file = path.join(ROOT, "apps", app, "next.config.ts");
  if (!fs.existsSync(file)) {
    fails.push(`apps/${app}/next.config.ts: 文件不存在`);
    continue;
  }
  const text = fs.readFileSync(file, "utf8");
  for (const host of REQUIRED_HOSTS) {
    if (!text.includes(`"${host}"`)) {
      fails.push(
        `apps/${app}/next.config.ts: allowedDevOrigins 缺 "${host}"（缺失即静默挂起 hydration）`,
      );
    }
  }
}

if (fails.length > 0) {
  console.error(`FAIL: dev hostname 白名单（${fails.length} 项）：`);
  for (const f of fails) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(
  "PASS: 5 个 Next app 的 allowedDevOrigins 均含 dev.lernu.cc + *.dev.lernu.cc。",
);
