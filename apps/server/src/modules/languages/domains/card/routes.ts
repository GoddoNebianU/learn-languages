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
  serializeCardMeanings,
} from "@/modules/languages/domains/card/card-serializer";

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** 公开 REST `/api/v1/cards/:id` 契约（Bearer `ll_` key）。 */
export function createCardRoutes() {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", apiKeyMiddleware());

  app.put("/:id", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const cardId = parseId(c.req.param("id"));
    if (!cardId) return c.json({ error: "Invalid card ID" }, 400);

    const existing = await serviceGetCardById(cardId);
    if (!existing) return c.json({ error: "Card not found" }, 404);

    const isOwner = await serviceCheckOwnership({
      deckId: existing.deckId,
      userId,
    });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const parsed = restCardUpdateSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }

    const result = await serviceUpdateCard({
      cardId,
      word: parsed.data.word,
      ipa: parsed.data.ipa,
      hidden: parsed.data.hidden,
      meanings: parsed.data.meanings,
    });
    if (!result.success) return c.json({ error: result.message }, 500);

    const card = await serviceGetCardById(cardId);
    if (!card) return c.json({ error: "Failed to fetch updated card" }, 500);

    return c.json({
      card: {
        id: card.id,
        deckId: card.deckId,
        word: card.word,
        ipa: card.ipa,
        queryLang: card.queryLang,
        cardType: card.cardType,
        hidden: card.hidden,
        meanings: serializeCardMeanings(card.meanings ?? []),
      },
    });
  });

  app.delete("/:id", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const cardId = parseId(c.req.param("id"));
    if (!cardId) return c.json({ error: "Invalid card ID" }, 400);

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
