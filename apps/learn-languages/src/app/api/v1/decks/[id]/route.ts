export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import {
  requireAuth,
  parseIdParam,
  parseBody,
  forbidden,
  notFound,
  actionError,
  withApiRoute,
} from "@/lib/api-route-helpers";
import { visibilitySchema } from "@/lib/validation";
import {
  serviceGetDeckById,
  serviceUpdateDeck,
  serviceDeleteDeck,
  serviceCheckOwnership,
} from "@/modules/deck/deck-service";

const deckUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  desc: z.string().optional(),
  visibility: visibilitySchema.optional(),
});

export const GET = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const deckId = await parseIdParam(params, "deck ID");
  if (deckId instanceof NextResponse) return deckId;

  const result = await serviceGetDeckById({ deckId });
  if (!result.success || !result.data) return notFound("Deck not found");

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner && result.data.visibility !== "PUBLIC") {
    return forbidden();
  }

  return NextResponse.json({ deck: result.data });
}, "GET /api/v1/decks/[id]");

export const PUT = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const deckId = await parseIdParam(params, "deck ID");
  if (deckId instanceof NextResponse) return deckId;

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return forbidden();

  const data = await parseBody(request, deckUpdateSchema);
  if (data instanceof NextResponse) return data;

  const result = await serviceUpdateDeck({
    deckId,
    name: data.name,
    desc: data.desc,
    visibility: data.visibility,
  });
  const err = actionError(result);
  if (err) return err;

  const full = await serviceGetDeckById({ deckId });
  return NextResponse.json({ deck: full.data });
}, "PUT /api/v1/decks/[id]");

export const DELETE = withApiRoute<{ id: string }>(async (request: NextRequest, { params }) => {
  const userId = await requireAuth(request);
  if (userId instanceof NextResponse) return userId;

  const deckId = await parseIdParam(params, "deck ID");
  if (deckId instanceof NextResponse) return deckId;

  const isOwner = await serviceCheckOwnership({ deckId, userId });
  if (!isOwner) return forbidden();

  const result = await serviceDeleteDeck({ deckId });
  const err = actionError(result);
  if (err) return err;

  return new NextResponse(null, { status: 204 });
}, "DELETE /api/v1/decks/[id]");
