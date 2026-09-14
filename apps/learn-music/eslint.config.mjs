import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import promise from "eslint-plugin-promise";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "dist/**", "next-env.d.ts"]),
  {
    plugins: { promise },
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/exhaustive-deps": "off",
      // 根 AGENTS.md 通用代码纪律的机器强制（learn-ai 为纯服务端，另行裁剪）
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true },
      ],
      "no-alert": "error",
      "react/forbid-elements": ["error", { forbid: ["svg"] }],
      "promise/catch-or-return": ["error", { allowFinally: true }],
      // AGENTS.md 硬约束「不读取任何 process.env」的机器强制（零 env 依赖是设计不变量）
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[object.name='process'][property.name='env']",
          message:
            "learn-music 不读取任何 process.env（AGENTS.md 硬约束：零 env 依赖，next build 与 standalone server 都不需要业务环境变量）",
        },
      ],
    },
  },
]);

export default eslintConfig;
