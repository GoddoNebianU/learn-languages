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
    port: 43231,
    allowedHosts: ["dev.lernu.cc", ".dev.lernu.cc"],
    proxy: {
      // `^/api/` (regex) instead of `/api`: the plain prefix also swallowed the
      // client route `/api-docs` and sent it to the API host (502 in dev).
      "^/api/": {
        target: "http://lang.dev.lernu.cc:43220",
        changeOrigin: true,
      },
    },
  },
});
