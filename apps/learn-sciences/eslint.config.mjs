import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import promise from "eslint-plugin-promise";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "dist/**", "next-env.d.ts", "public/sw.js*"]),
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
      // AGENTS.md「不读取业务 process.env（仅 NODE_ENV）」的机器强制
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][computed=false][property.name!='NODE_ENV']",
          message:
            "learn-sciences 只允许读 process.env.NODE_ENV（AGENTS.md：无业务 env 依赖）",
        },
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][computed=true]",
          message:
            "learn-sciences 只允许读 process.env.NODE_ENV——禁止计算式访问绕过（AGENTS.md：无业务 env 依赖）",
        },
      ],
    },
  },
]);

export default eslintConfig;
