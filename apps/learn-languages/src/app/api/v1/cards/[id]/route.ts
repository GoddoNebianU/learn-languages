export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  parseIdParam,
  parseBody,
  forbidden,
  notFound,
  actionError,
  withApiRoute,
} from "@/lib/api-route-helpers";
import { serviceCheckOwnership } from "@/modules/deck/deck-service";
import {
  serviceGetCardById,
  serviceUpdateCard,
  serviceDeleteCard,
} from "@/modules/card/card-service";
import { restCardUpdateSchema, serializeCardMeanings } from "@/modules/card/card-serializer";

async function getCardDeckId(cardId: number): Promise<number | null> {
  const card = await serviceGetCardById(cardId);
  return card?.deckId ?? null;
}

export const PUT = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const cardId = await parseIdParam(params, "card ID");
  if (cardId instanceof NextResponse) return cardId;

  const deckId = await getCardDeckId(cardId);
  if (!deckId) return notFound("Card not found");

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return forbidden();

  const data = await parseBody(request, restCardUpdateSchema);
  if (data instanceof NextResponse) return data;

  const result = await serviceUpdateCard({
    cardId,
    word: data.word,
    ipa: data.ipa,
    hidden: data.hidden,
    meanings: data.meanings,
  });
  const err = actionError(result);
  if (err) return err;

  const card = await serviceGetCardById(cardId);
  if (!card) return NextResponse.json({ error: "Failed to fetch updated card" }, { status: 500 });

  return NextResponse.json({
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
}, "PUT /api/v1/cards/[id]");

export const DELETE = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const cardId = await parseIdParam(params, "card ID");
  if (cardId instanceof NextResponse) return cardId;

  const deckId = await getCardDeckId(cardId);
  if (!deckId) return notFound("Card not found");

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return forbidden();

  const result = await serviceDeleteCard({ cardId });
  const err = actionError(result);
  if (err) return err;

  return new NextResponse(null, { status: 204 });
}, "DELETE /api/v1/cards/[id]");
