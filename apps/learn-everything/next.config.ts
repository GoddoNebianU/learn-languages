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
  // dev hostname 白名单（-H 0.0.0.0 不在 Next 默认白名单）。/etc/hosts 把 dev.lernu.cc
  // 和所有 *.dev.lernu.cc 子域都指向本机，任意 hostname+port 组合都能到达本 app；
  // 缺失的 hostname 会导致 HMR websocket 被拒、hydration 静默挂起（页面渲染但完全点不动）。
  allowedDevOrigins: ["dev.lernu.cc", "*.dev.lernu.cc"],
};

export default withNextIntl(nextConfig);
