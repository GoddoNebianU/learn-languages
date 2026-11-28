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
  serializeCardMeanings,
} from "@/modules/languages/domains/card/card-serializer";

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

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function serializeCard(card: {
  id: number;
  deckId: number;
  word: string;
  ipa: string | null;
  queryLang: string;
  cardType: string;
  hidden: boolean;
  meanings: Parameters<typeof serializeCardMeanings>[0];
}) {
  return {
    id: card.id,
    deckId: card.deckId,
    word: card.word,
    ipa: card.ipa,
    queryLang: card.queryLang,
    cardType: card.cardType,
    hidden: card.hidden,
    meanings: serializeCardMeanings(card.meanings ?? []),
  };
}

/** 公开 REST `/api/v1/decks` 契约（Bearer `ll_` key）。 */
export function createDeckRoutes() {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", apiKeyMiddleware());

  app.get("/", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);
    const result = await serviceGetDecksByUserId({ userId });
    if (!result.success || !result.data) {
      return c.json({ error: result.message }, 500);
    }
    return c.json({ decks: result.data });
  });

  app.post("/", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const parsed = deckCreateSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }

    const created = await serviceCreateDeck({
      name: parsed.data.name,
      desc: parsed.data.desc,
      userId,
      visibility: parsed.data.visibility ?? "PRIVATE",
    });
    if (!created.success || !created.deckId) {
      return c.json({ error: created.message }, 500);
    }

    const full = await serviceGetDeckById({ deckId: created.deckId });
    return c.json({ deck: full.data }, 201);
  });

  app.get("/:id", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const deckId = parseId(c.req.param("id"));
    if (!deckId) return c.json({ error: "Invalid deck ID" }, 400);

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
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const deckId = parseId(c.req.param("id"));
    if (!deckId) return c.json({ error: "Invalid deck ID" }, 400);

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const parsed = deckUpdateSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }

    const result = await serviceUpdateDeck({
      deckId,
      name: parsed.data.name,
      desc: parsed.data.desc,
      visibility: parsed.data.visibility,
    });
    if (!result.success) return c.json({ error: result.message }, 500);

    const full = await serviceGetDeckById({ deckId });
    return c.json({ deck: full.data });
  });

  app.delete("/:id", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const deckId = parseId(c.req.param("id"));
    if (!deckId) return c.json({ error: "Invalid deck ID" }, 400);

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const result = await serviceDeleteDeck({ deckId });
    if (!result.success) return c.json({ error: result.message }, 500);
    return c.body(null, 204);
  });

  app.get("/:id/cards", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const deckId = parseId(c.req.param("id"));
    if (!deckId) return c.json({ error: "Invalid deck ID" }, 400);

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
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const deckId = parseId(c.req.param("id"));
    if (!deckId) return c.json({ error: "Invalid deck ID" }, 400);

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden — not deck owner" }, 403);

    const parsed = restCardCreateSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }
    const data = parsed.data;

    const created = await serviceCreateCard({
      deckId,
      word: data.word,
      ipa: data.ipa ?? null,
      queryLang: data.queryLang,
      cardType: data.cardType,
      meanings: data.meanings,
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
