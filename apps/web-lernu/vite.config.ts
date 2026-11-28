import { createViteConfig } from "@lernu/config/vite";

export default createViteConfig({
  port: 43230,
  proxyTarget: "http://dev.lernu.cc:43220",
  proxyOrigin: "http://dev.lernu.cc:43220",
});
