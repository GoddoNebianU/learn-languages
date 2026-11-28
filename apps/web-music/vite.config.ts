import { createViteConfig } from "@lernu/config/vite";

export default createViteConfig({
  port: 43232,
  proxyTarget: "http://music.dev.lernu.cc:43220",
});
