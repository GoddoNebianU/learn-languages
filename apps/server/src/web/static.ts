import path from "node:path";
import type { Context } from "hono";
import type { AppVariables } from "@/types";

const IMMUTABLE_PREFIX = "/assets/";

/**
 * 生产环境单页应用静态服务：命中真实文件则返回，否则回退 index.html。
 * 带扩展名的未命中路径返回 404，避免把静态资源 404 伪装成 HTML。
 */
export function createSpaHandler(root: string) {
  const normalizedRoot = path.resolve(root);
  const indexFile = Bun.file(path.join(normalizedRoot, "index.html"));

  return async (c: Context<{ Variables: AppVariables }>) => {
    const url = new URL(c.req.url);
    if (url.pathname.startsWith("/api/")) {
      return c.json({ error: "Not Found" }, 404);
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";

    const filePath = path.resolve(normalizedRoot, `.${pathname}`);
    const insideRoot =
      filePath === normalizedRoot ||
      filePath.startsWith(`${normalizedRoot}${path.sep}`);
    if (!insideRoot) return c.text("Not Found", 404);

    const file = Bun.file(filePath);
    if (await file.exists()) {
      const headers = new Headers({
        "content-type": file.type || "application/octet-stream",
      });
      if (pathname.startsWith(IMMUTABLE_PREFIX)) {
        headers.set("cache-control", "public, max-age=31536000, immutable");
      }
      return new Response(file, { headers });
    }

    if (path.extname(pathname) !== "") return c.text("Not Found", 404);

    return new Response(indexFile, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache",
      },
    });
  };
}
