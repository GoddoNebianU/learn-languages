import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { serviceGetDecksByUserId, serviceCreateDeck, serviceGetDeckById } from "@/modules/deck/deck-service";

const deckCreateSchema = z.object({
  name: z.string().min(1),
  desc: z.string().optional().default(""),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
});

export async function GET(request: NextRequest) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = await serviceGetDecksByUserId({ userId });
  if (!result.success || !result.data) return NextResponse.json({ error: result.message }, { status: 500 });

  return NextResponse.json({ decks: result.data });
}

export async function POST(request: NextRequest) {
  const userId = await getApiUserId(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = deckCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;

  const created = await serviceCreateDeck({
    name: data.name,
    desc: data.desc,
    userId,
    visibility: data.visibility ?? "PRIVATE",
  });
  if (!created.success || !created.deckId) return NextResponse.json({ error: created.message }, { status: 500 });

  const full = await serviceGetDeckById({ deckId: created.deckId });
  return NextResponse.json({ deck: full.data }, { status: 201 });
}
