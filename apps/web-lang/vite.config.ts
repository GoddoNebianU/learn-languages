import { createViteConfig } from "@lernu/config/vite";

export default createViteConfig({
  port: 43231,
  proxyTarget: "http://localhost:43220",
  proxyPath: "^/api/",
});
