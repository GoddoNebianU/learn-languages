import { Hono } from "hono";
import { z } from "zod";
import type { AppVariables } from "@/types";
import { apiKeyMiddleware } from "@/modules/languages/api-auth";
import { visibilitySchema } from "@/modules/languages/validation";
import {
  serviceCreateDeck,
  serviceDeleteDeck,
  serviceGetDeckById,
  serviceGetDecksByUserId,
  serviceCheckOwnership,
  serviceUpdateDeck,
} from "@/modules/languages/domains/deck/deck-service";
import {
  serviceCreateCard,
  serviceGetCardById,
  serviceGetCardsByDeckId,
} from "@/modules/languages/domains/card/card-service";
import {
  restCardCreateSchema,
  serializeCard,
} from "@/modules/languages/domains/card/card-serializer";
import { parseRestBody, parseRestId } from "@/lib/rest-helpers";

const deckCreateSchema = z.object({
  name: z.string().min(1),
  desc: z.string().optional().default(""),
  visibility: visibilitySchema.optional(),
});

const deckUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  desc: z.string().optional(),
  visibility: visibilitySchema.optional(),
});

/** 公开 REST `/api/v1/decks` 契约（Bearer `ll_` key）。 */
type DeckRoutesVariables = AppVariables & { userId: string };

export function createDeckRoutes() {
  const app = new Hono<{ Variables: DeckRoutesVariables }>();

  app.use("*", apiKeyMiddleware());

  app.get("/", async (c) => {
    const userId = c.get("userId");
    const result = await serviceGetDecksByUserId({ userId });
    if (!result.success || !result.data) {
      return c.json({ error: result.message }, 500);
    }
    return c.json({ decks: result.data });
  });

  app.post("/", async (c) => {
    const userId = c.get("userId");

    const parsed = await parseRestBody(c, deckCreateSchema);
    if (parsed instanceof Response) return parsed;

    const created = await serviceCreateDeck({
      name: parsed.name,
      desc: parsed.desc,
      userId,
      visibility: parsed.visibility ?? "PRIVATE",
    });
    if (!created.success || !created.deckId) {
      return c.json({ error: created.message }, 500);
    }

    const full = await serviceGetDeckById({ deckId: created.deckId });
    return c.json({ deck: full.data }, 201);
  });

  app.get("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const result = await serviceGetDeckById({ deckId });
    if (!result.success || !result.data)
      return c.json({ error: "Deck not found" }, 404);

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner && result.data.visibility !== "PUBLIC") {
      return c.json({ error: "Forbidden" }, 403);
    }
    return c.json({ deck: result.data });
  });

  app.put("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const parsed = await parseRestBody(c, deckUpdateSchema);
    if (parsed instanceof Response) return parsed;

    const result = await serviceUpdateDeck({
      deckId,
      name: parsed.name,
      desc: parsed.desc,
      visibility: parsed.visibility,
    });
    if (!result.success) return c.json({ error: result.message }, 500);

    const full = await serviceGetDeckById({ deckId });
    return c.json({ deck: full.data });
  });

  app.delete("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const result = await serviceDeleteDeck({ deckId });
    if (!result.success) return c.json({ error: result.message }, 500);
    return c.body(null, 204);
  });

  app.get("/:id/cards", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) {
      const deck = await serviceGetDeckById({ deckId });
      if (!deck.success || !deck.data)
        return c.json({ error: "Deck not found" }, 404);
      if (deck.data.visibility !== "PUBLIC")
        return c.json({ error: "Forbidden" }, 403);
    }

    const cards = await serviceGetCardsByDeckId({
      deckId,
      includeHidden: isOwner,
    });
    return c.json({ cards: cards.map(serializeCard) });
  });

  app.post("/:id/cards", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden — not deck owner" }, 403);

    const parsed = await parseRestBody(c, restCardCreateSchema);
    if (parsed instanceof Response) return parsed;
    const created = await serviceCreateCard({
      deckId,
      word: parsed.word,
      ipa: parsed.ipa ?? null,
      queryLang: parsed.queryLang,
      cardType: parsed.cardType,
      meanings: parsed.meanings,
    });
    if (!created.success || !created.cardId) {
      return c.json({ error: created.message }, 500);
    }

    const card = await serviceGetCardById(created.cardId);
    if (!card) return c.json({ error: "Created but failed to fetch" }, 500);
    return c.json({ card: serializeCard(card) }, 201);
  });

  return app;
}
