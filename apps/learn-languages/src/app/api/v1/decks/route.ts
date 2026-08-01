export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { requireAuth, parseBody, withApiRoute } from "@/lib/api-route-helpers";
import { visibilitySchema } from "@/lib/validation";
import {
  serviceGetDecksByUserId,
  serviceCreateDeck,
  serviceGetDeckById,
} from "@/modules/deck/deck-service";

const deckCreateSchema = z.object({
  name: z.string().min(1),
  desc: z.string().optional().default(""),
  visibility: visibilitySchema.optional(),
});

export const GET = withApiRoute(async (request: NextRequest) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const result = await serviceGetDecksByUserId({ userId });
  if (!result.success || !result.data)
    return NextResponse.json({ error: result.message }, { status: 500 });

  return NextResponse.json({ decks: result.data });
}, "GET /api/v1/decks");

export const POST = withApiRoute(async (request: NextRequest) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const data = await parseBody(request, deckCreateSchema);
  if (data instanceof NextResponse) return data;

  const created = await serviceCreateDeck({
    name: data.name,
    desc: data.desc,
    userId,
    visibility: data.visibility ?? "PRIVATE",
  });
  if (!created.success || !created.deckId)
    return NextResponse.json({ error: created.message }, { status: 500 });

  const full = await serviceGetDeckById({ deckId: created.deckId });
  return NextResponse.json({ deck: full.data }, { status: 201 });
}, "POST /api/v1/decks");
