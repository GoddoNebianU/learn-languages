import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    react({
      babel: {
        plugins: [["babel-plugin-react-compiler", {}]],
      },
    }),
    tailwindcss(),
  ],
  server: {
    port: 43230,
    allowedHosts: ["dev.lernu.cc", ".dev.lernu.cc"],
    proxy: {
      "/api": {
        target: "http://dev.lernu.cc:43220",
        changeOrigin: true,
        configure(proxy) {
          // better-auth checks the Origin header against BETTER_AUTH_URL and
          // trustedOrigins. In dev the SPA runs on :43230 while the Hono
          // gateway runs on :43220, so forward the gateway-origin while
          // proxying (same-site cookies still work because both hosts share
          // the dev.lernu.cc parent domain).
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("origin", "http://dev.lernu.cc:43220");
          });
        },
      },
    },
  },
});
