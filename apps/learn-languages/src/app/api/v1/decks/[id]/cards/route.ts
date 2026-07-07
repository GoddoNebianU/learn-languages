import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { serviceCheckOwnership, serviceGetDeckById } from "@/modules/deck/deck-service";
import {
  serviceGetCardsByDeckId,
  serviceCreateCard,
  serviceGetCardById,
} from "@/modules/card/card-service";

const cardMeaningSchema = z.object({
  partOfSpeech: z.string().nullable(),
  definition: z.string(),
  examples: z.array(z.object({
    example: z.string(),
    translation: z.string().nullable().optional(),
  })).default([]),
});

const cardCreateSchema = z.object({
  word: z.string().min(1),
  ipa: z.string().nullable().optional(),
  queryLang: z.string().optional().default("English"),
  cardType: z.enum(["WORD", "PHRASE", "SENTENCE"]).optional().default("WORD"),
  meanings: z.array(cardMeaningSchema).optional().default([]),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deckId = parseInt(id, 10);
  if (isNaN(deckId)) return NextResponse.json({ error: "Invalid deck ID" }, { status: 400 });

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) {
    const deck = await serviceGetDeckById({ deckId });
    if (!deck.success || !deck.data) return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    if (deck.data.visibility !== "PUBLIC") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
      meanings: (c.meanings ?? []).map((m) => ({
        partOfSpeech: m.partOfSpeech,
        definition: m.definition,
        examples: (m.examples ?? []).map((e) => ({ example: e.example, translation: e.translation })),
      })),
    })),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deckId = parseInt(id, 10);
  if (isNaN(deckId)) return NextResponse.json({ error: "Invalid deck ID" }, { status: 400 });

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return NextResponse.json({ error: "Forbidden — not deck owner" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = cardCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  const created = await serviceCreateCard({
    deckId,
    word: data.word,
    ipa: data.ipa ?? null,
    queryLang: data.queryLang,
    cardType: data.cardType,
    meanings: data.meanings,
  });
  if (!created.success || !created.cardId) return NextResponse.json({ error: created.message }, { status: 500 });

  const card = await serviceGetCardById(created.cardId);
  if (!card) return NextResponse.json({ error: "Created but failed to fetch" }, { status: 500 });

  return NextResponse.json({
    card: {
      id: card.id, deckId: card.deckId, word: card.word, ipa: card.ipa,
      queryLang: card.queryLang, cardType: card.cardType, hidden: card.hidden,
      meanings: (card.meanings ?? []).map((m) => ({ partOfSpeech: m.partOfSpeech, definition: m.definition, examples: (m.examples ?? []).map((e) => ({ example: e.example, translation: e.translation })) })),
    },
  }, { status: 201 });
}
