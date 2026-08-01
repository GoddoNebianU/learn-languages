export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  parseIdParam,
  parseBody,
  forbidden,
  notFound,
  withApiRoute,
} from "@/lib/api-route-helpers";
import { serviceCheckOwnership, serviceGetDeckById } from "@/modules/deck/deck-service";
import {
  serviceGetCardsByDeckId,
  serviceCreateCard,
  serviceGetCardById,
} from "@/modules/card/card-service";
import { restCardCreateSchema, serializeCardMeanings } from "@/modules/card/card-serializer";

export const GET = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const deckId = await parseIdParam(params, "deck ID");
  if (deckId instanceof NextResponse) return deckId;

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) {
    const deck = await serviceGetDeckById({ deckId });
    if (!deck.success || !deck.data) return notFound("Deck not found");
    if (deck.data.visibility !== "PUBLIC") return forbidden();
  }

  const cards = await serviceGetCardsByDeckId({ deckId, includeHidden: isOwner });

  return NextResponse.json({
    cards: cards.map((c) => ({
      id: c.id,
      deckId: c.deckId,
      word: c.word,
      ipa: c.ipa,
      queryLang: c.queryLang,
      cardType: c.cardType,
      hidden: c.hidden,
      meanings: serializeCardMeanings(c.meanings ?? []),
    })),
  });
}, "GET /api/v1/decks/[id]/cards");

export const POST = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const deckId = await parseIdParam(params, "deck ID");
  if (deckId instanceof NextResponse) return deckId;

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return forbidden("Forbidden — not deck owner");

  const data = await parseBody(request, restCardCreateSchema);
  if (data instanceof NextResponse) return data;

  const created = await serviceCreateCard({
    deckId,
    word: data.word,
    ipa: data.ipa ?? null,
    queryLang: data.queryLang,
    cardType: data.cardType,
    meanings: data.meanings,
  });
  if (!created.success || !created.cardId)
    return NextResponse.json({ error: created.message }, { status: 500 });

  const card = await serviceGetCardById(created.cardId);
  if (!card) return NextResponse.json({ error: "Created but failed to fetch" }, { status: 500 });

  return NextResponse.json(
    {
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
    },
    { status: 201 }
  );
}, "POST /api/v1/decks/[id]/cards");
