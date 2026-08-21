import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import promise from "eslint-plugin-promise";

// 纯服务端（Hono）裁剪版：根 AGENTS.md 通用代码纪律中适用于无 JSX 服务端的子集。
// UI 专属规则（no-alert、react/forbid-elements）不在此开启。
const eslintConfig = defineConfig([
  globalIgnores(["dist/**"]),
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    plugins: { "@typescript-eslint": tseslint.plugin, promise },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true },
      ],
      "promise/catch-or-return": ["error", { allowFinally: true }],
    },
  },
]);

export default eslintConfig;
