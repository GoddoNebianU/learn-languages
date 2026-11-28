import { resolve } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions, type UserConfig } from "vite";

export interface ViteAppConfig {
  /** Dev server port. */
  port: number;
  /** Hono gateway origin that receives `/api` requests in dev. */
  proxyTarget: string;
  /** Proxy key; `^/api/` for apps whose client routes can start with `/api-`. */
  proxyPath?: string;
  /** Rewrites the proxied Origin header (needed by the better-auth host). */
  proxyOrigin?: string;
  /** Allowed Host headers; defaults to the shared dev hosts. */
  allowedHosts?: string[];
}

const DEFAULT_ALLOWED_HOSTS = ["dev.lernu.cc", ".dev.lernu.cc"];

function createProxy({
  proxyPath = "/api",
  proxyTarget,
  proxyOrigin,
}: Pick<ViteAppConfig, "proxyPath" | "proxyTarget" | "proxyOrigin">): Record<
  string,
  ProxyOptions
> {
  const configure: ProxyOptions["configure"] = proxyOrigin
    ? (proxy) => {
        proxy.on("proxyReq", (proxyReq) => {
          proxyReq.setHeader("origin", proxyOrigin);
        });
      }
    : undefined;

  return {
    [proxyPath]: {
      target: proxyTarget,
      changeOrigin: true,
      configure,
    },
  };
}

/**
 * Shared Vite config for the three lernu.cc SPAs. Expects Vite to run from the
 * app root (the `@` alias resolves to `<cwd>/src`).
 */
export function createViteConfig({
  port,
  proxyTarget,
  proxyPath = "/api",
  proxyOrigin,
  allowedHosts = DEFAULT_ALLOWED_HOSTS,
}: ViteAppConfig): UserConfig {
  return defineConfig({
    resolve: {
      alias: {
        "@": resolve(process.cwd(), "src"),
      },
    },
    plugins: [
      // @vitejs/plugin-react v6 removed the old `babel.plugins` escape hatch;
      // React Compiler is enabled through the supported `compiler` option.
      react({ compiler: true }),
      tailwindcss(),
    ],
    server: {
      port,
      allowedHosts,
      proxy: createProxy({ proxyPath, proxyTarget, proxyOrigin }),
    },
  });
}
