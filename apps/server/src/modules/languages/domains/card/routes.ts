import { Hono } from "hono";
import type { AppVariables } from "@/types";
import { apiKeyMiddleware } from "@/modules/languages/api-auth";
import { serviceCheckOwnership } from "@/modules/languages/domains/deck/deck-service";
import {
  serviceDeleteCard,
  serviceGetCardById,
  serviceUpdateCard,
} from "@/modules/languages/domains/card/card-service";
import {
  restCardUpdateSchema,
  serializeCard,
} from "@/modules/languages/domains/card/card-serializer";
import { parseRestBody, parseRestId } from "@/lib/rest-helpers";

/** 公开 REST `/api/v1/cards/:id` 契约（Bearer `ll_` key）。 */
type CardRoutesVariables = AppVariables & { userId: string };

export function createCardRoutes() {
  const app = new Hono<{ Variables: CardRoutesVariables }>();

  app.use("*", apiKeyMiddleware());

  app.put("/:id", async (c) => {
    const userId = c.get("userId");

    const cardId = parseRestId(c, "card ID");
    if (cardId instanceof Response) return cardId;

    const existing = await serviceGetCardById(cardId);
    if (!existing) return c.json({ error: "Card not found" }, 404);

    const isOwner = await serviceCheckOwnership({
      deckId: existing.deckId,
      userId,
    });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const parsed = await parseRestBody(c, restCardUpdateSchema);
    if (parsed instanceof Response) return parsed;

    const result = await serviceUpdateCard({
      cardId,
      word: parsed.word,
      ipa: parsed.ipa,
      hidden: parsed.hidden,
      meanings: parsed.meanings,
    });
    if (!result.success) return c.json({ error: result.message }, 500);

    const card = await serviceGetCardById(cardId);
    if (!card) return c.json({ error: "Failed to fetch updated card" }, 500);

    return c.json({ card: serializeCard(card) });
  });

  app.delete("/:id", async (c) => {
    const userId = c.get("userId");

    const cardId = parseRestId(c, "card ID");
    if (cardId instanceof Response) return cardId;

    const existing = await serviceGetCardById(cardId);
    if (!existing) return c.json({ error: "Card not found" }, 404);

    const isOwner = await serviceCheckOwnership({
      deckId: existing.deckId,
      userId,
    });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const result = await serviceDeleteCard({ cardId });
    if (!result.success) return c.json({ error: result.message }, 500);
    return c.body(null, 204);
  });

  return app;
}
