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
    port: 43232,
    allowedHosts: ["dev.lernu.cc", ".dev.lernu.cc"],
    proxy: {
      "/api": {
        target: "http://music.dev.lernu.cc:43220",
        changeOrigin: true,
      },
    },
  },
});
