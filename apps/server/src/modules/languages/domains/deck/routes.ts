import { Hono } from "hono";

import type { AppVariables } from "@/types";
import { apiKeyMiddleware } from "@/modules/languages/api-auth";
import {
  deckSchema,
  createDeck,
  deleteDeck,
  getDeck,
  listDecks,
  serviceCheckOwnership,
  updateDeck,
} from "./deck-service";
import { createCard, listCards, cardSchema } from "../card/card-repository";
import { parseRestBody, parseRestId } from "@/lib/rest-helpers";

const deckUpdateSchema = deckSchema.partial();
/** 公开 REST `/api/v1/decks` 契约（Bearer `ll_` key）。 */
type DeckRoutesVariables = AppVariables & { userId: string };

export function createDeckRoutes() {
  const app = new Hono<{ Variables: DeckRoutesVariables }>();

  app.use("*", apiKeyMiddleware());

  app.get("/", async (c) => {
    const userId = c.get("userId");
    return c.json({ decks: await listDecks(userId, userId) });
  });

  app.post("/", async (c) => {
    const userId = c.get("userId");

    const parsed = await parseRestBody(c, deckSchema);
    if (parsed instanceof Response) return parsed;

    return c.json({ deck: await createDeck(userId, parsed) }, 201);
  });
  app.get("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const deck = await getDeck(deckId);
    if (!deck) return c.json({ error: "Deck not found" }, 404);
    if (deck.userId !== userId && deck.visibility !== "PUBLIC")
      return c.json({ error: "Forbidden" }, 403);
    return c.json({ deck });
  });
  app.put("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    const parsed = await parseRestBody(c, deckUpdateSchema);
    if (parsed instanceof Response) return parsed;

    return c.json({ deck: await updateDeck(deckId, userId, parsed) });
  });
  app.delete("/:id", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden" }, 403);

    await deleteDeck(deckId, userId);
    return c.body(null, 204);
  });

  app.get("/:id/cards", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) {
      const deck = await getDeck(deckId);
      if (!deck) return c.json({ error: "Deck not found" }, 404);
      if (deck.visibility !== "PUBLIC")
        return c.json({ error: "Forbidden" }, 403);
    }

    const cards = await listCards({
      limit: 200,
      deckId,
      includeHidden: isOwner,
    });
    return c.json({ cards });
  });

  app.post("/:id/cards", async (c) => {
    const userId = c.get("userId");

    const deckId = parseRestId(c, "deck ID");
    if (deckId instanceof Response) return deckId;

    const isOwner = await serviceCheckOwnership({ deckId, userId });
    if (!isOwner) return c.json({ error: "Forbidden — not deck owner" }, 403);

    const parsed = await parseRestBody(c, cardSchema);
    if (parsed instanceof Response) return parsed;
    return c.json({ card: await createCard(deckId, parsed) }, 201);
  });
  return app;
}
