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
    "@lernu/infra-tooling",
  ],
};

export default withNextIntl(nextConfig);
