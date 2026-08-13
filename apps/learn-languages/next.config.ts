import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        port: "",
        pathname: "/u/**",
      },
    ],
  },
  reactCompiler: true,
  transpilePackages: [
    "@goddonebianu/design-system",
    "@lernu/shared-business",
    "@lernu/auth-tooling",
    "@lernu/infra-tooling",
    "@t3-oss/env-nextjs",
  ],
  allowedDevOrigins: ["127.0.0.1"],
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
