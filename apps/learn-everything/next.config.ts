import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  reactCompiler: true,
  transpilePackages: [
    "@goddonebianu/design-system",
    "@lernu/shared-business",
    "@lernu/auth-tooling",
    "@lernu/infra-tooling",
    "@t3-oss/env-nextjs",
  ],
  // dev 经 /etc/hosts 的 dev.lernu.cc 访问（SSO cookie 域需要），而 dev server 以
  // -H 0.0.0.0 启动 → 该 hostname 不在默认白名单。缺了它 HMR websocket 会被拒，
  // 且页面 hydration 静默挂起（表单无 onSubmit，登录表现为"点了没反应"）。
  allowedDevOrigins: ["dev.lernu.cc"],
};

export default withNextIntl(nextConfig);
