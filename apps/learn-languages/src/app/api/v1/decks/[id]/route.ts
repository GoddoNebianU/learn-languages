import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import {
  serviceGetDeckById,
  serviceUpdateDeck,
  serviceDeleteDeck,
  serviceCheckOwnership,
} from "@/modules/deck/deck-service";

const deckUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  desc: z.string().optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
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

  const result = await serviceGetDeckById({ deckId });
  if (!result.success || !result.data) return NextResponse.json({ error: "Deck not found" }, { status: 404 });

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner && result.data.visibility !== "PUBLIC") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ deck: result.data });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deckId = parseInt(id, 10);
  if (isNaN(deckId)) return NextResponse.json({ error: "Invalid deck ID" }, { status: 400 });

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = deckUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  const result = await serviceUpdateDeck({
    deckId,
    name: data.name,
    desc: data.desc,
    visibility: data.visibility,
  });
  if (!result.success) return NextResponse.json({ error: result.message }, { status: 500 });

  const full = await serviceGetDeckById({ deckId });
  return NextResponse.json({ deck: full.data });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deckId = parseInt(id, 10);
  if (isNaN(deckId)) return NextResponse.json({ error: "Invalid deck ID" }, { status: 400 });

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const result = await serviceDeleteDeck({ deckId });
  if (!result.success) return NextResponse.json({ error: result.message }, { status: 500 });

  return new NextResponse(null, { status: 204 });
}
