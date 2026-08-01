import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import rawConfig from "./config.json";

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
  transpilePackages: ["@goddonebianu/design-system", "@lernu/shared-business"],
  allowedDevOrigins: ["127.0.0.1"],
  // Inline NEXT_PUBLIC_* at build time from config.json so client bundles get
  // the values baked in (Next.js inlines process.env.NEXT_PUBLIC_* statically).
  env: {
    NEXT_PUBLIC_BASE_URL: rawConfig.public?.baseUrl ?? "https://lang.lernu.cc",
    NEXT_PUBLIC_LERNU_ORIGIN: rawConfig.public?.lernuOrigin ?? "https://lernu.cc",
    NEXT_PUBLIC_POSTHOG_KEY: rawConfig.public?.posthogKey ?? "",
    NEXT_PUBLIC_POSTHOG_HOST: rawConfig.public?.posthogHost ?? "https://app.posthog.com",
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
