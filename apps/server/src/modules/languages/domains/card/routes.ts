import { Hono } from "hono";
import type { AppVariables } from "@/types";
import { getDb } from "@/db";
import { apiKeyMiddleware } from "../../api-auth";
import { parseRestBody, parseRestId } from "@/lib/rest-helpers";
import { editSchema, updateCard } from "./card-repository";

export function createCardRoutes() {
  const app = new Hono<{
    Variables: AppVariables & { userId: string; cardId: number };
  }>();
  app.use("*", apiKeyMiddleware());
  app.use("/:id", async (c, next) => {
    const id = parseRestId(c, "card ID");
    if (id instanceof Response) return id;
    const card = await getDb().card.findUnique({
      where: { id },
      select: { deck: { select: { userId: true } } },
    });
    if (!card) return c.json({ error: "Card not found" }, 404);
    if (card.deck.userId !== c.get("userId"))
      return c.json({ error: "Forbidden" }, 403);
    c.set("cardId", id);
    await next();
  });
  app.put("/:id", async (c) => {
    const data = await parseRestBody(c, editSchema);
    if (data instanceof Response) return data;
    return c.json({ card: await updateCard(c.get("cardId"), data) });
  });
  app.delete("/:id", async (c) => {
    await getDb().card.delete({ where: { id: c.get("cardId") } });
    return c.body(null, 204);
  });
  return app;
}
