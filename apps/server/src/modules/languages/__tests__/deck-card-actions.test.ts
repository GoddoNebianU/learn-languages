import { afterEach, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@generated/languages/client";
import { runWithLanguageContext } from "../context";
import { setLanguagesPrismaForTests } from "../db";
import {
  actionCreateDeck,
  actionGetDecksByUserId,
  actionUpdateDeck,
} from "../domains/deck/deck-action";
import { actionCreateCard } from "../domains/card/card-action";

interface FakeState {
  deckOwner: string;
  createdDeckId: number;
  createdCardId: number;
  activityWrites: number;
}

function createFakePrisma(state: FakeState): PrismaClient {
  const now = new Date("2026-01-02T03:04:05.000Z");
  const deckRow = {
    id: 1,
    name: "Existing",
    desc: "",
    userId: "u2",
    visibility: "PUBLIC",
    createdAt: now,
    updatedAt: now,
    sortOrder: 0,
    _count: { cards: 2 },
  };

  const fake = {
    deck: {
      count: async () => 0,
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        ...data,
        id: state.createdDeckId,
        createdAt: now,
        updatedAt: now,
      }),
      findMany: async () => [deckRow],
      findUnique: async () => ({
        userId: state.deckOwner,
        visibility: "PUBLIC",
      }),
      update: async () => ({}),
      delete: async () => ({}),
    },
    card: {
      count: async () => 0,
      create: async () => ({ id: state.createdCardId }),
    },
    activityLog: {
      create: async () => {
        state.activityWrites += 1;
        return {};
      },
    },
  };

  return fake as unknown as PrismaClient;
}

function runAsUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return runWithLanguageContext(
    { userId, headers: new Headers(), ip: null, userAgent: null },
    fn,
  );
}

describe("deck and card actions", () => {
  afterEach(() => {
    setLanguagesPrismaForTests(null);
  });

  it("creates a deck for the current user and logs activity", async () => {
    const state: FakeState = {
      deckOwner: "u1",
      createdDeckId: 11,
      createdCardId: 5,
      activityWrites: 0,
    };
    setLanguagesPrismaForTests(createFakePrisma(state));

    const result = await runAsUser("u1", () =>
      actionCreateDeck({ name: "My deck" }),
    );

    expect(result).toMatchObject({ success: true, deckId: 11 });
    expect(state.activityWrites).toBe(1);
  });

  it("lists decks and preserves date values", async () => {
    const state: FakeState = {
      deckOwner: "u1",
      createdDeckId: 11,
      createdCardId: 5,
      activityWrites: 0,
    };
    setLanguagesPrismaForTests(createFakePrisma(state));

    const result = await runAsUser("u1", () =>
      actionGetDecksByUserId({ userId: "u1" }),
    );

    expect(result.success).toBe(true);
    expect(result.data?.[0]?.createdAt).toBeInstanceOf(Date);
    expect(result.data?.[0]?.visibility).toBe("PUBLIC");
  });

  it("rejects updating a deck owned by someone else", async () => {
    const state: FakeState = {
      deckOwner: "u2",
      createdDeckId: 11,
      createdCardId: 5,
      activityWrites: 0,
    };
    setLanguagesPrismaForTests(createFakePrisma(state));

    const result = await runAsUser("u1", () =>
      actionUpdateDeck({ deckId: 1, name: "Hijack" }),
    );

    expect(result.success).toBe(false);
    expect(result.message).toContain("permission");
  });

  it("creates a card when the user owns the deck", async () => {
    const state: FakeState = {
      deckOwner: "u1",
      createdDeckId: 11,
      createdCardId: 5,
      activityWrites: 0,
    };
    setLanguagesPrismaForTests(createFakePrisma(state));

    const result = await runAsUser("u1", () =>
      actionCreateCard({
        deckId: 1,
        word: "bonjour",
        queryLang: "French",
        cardType: "WORD",
        meanings: [{ partOfSpeech: null, definition: "hello", examples: [] }],
      }),
    );

    expect(result).toMatchObject({ success: true, cardId: 5 });
  });

  it("rejects adding a card to a deck owned by someone else", async () => {
    const state: FakeState = {
      deckOwner: "u2",
      createdDeckId: 11,
      createdCardId: 5,
      activityWrites: 0,
    };
    setLanguagesPrismaForTests(createFakePrisma(state));

    const result = await runAsUser("u1", () =>
      actionCreateCard({
        deckId: 1,
        word: "bonjour",
        queryLang: "French",
        cardType: "WORD",
        meanings: [{ partOfSpeech: null, definition: "hello", examples: [] }],
      }),
    );

    expect(result.success).toBe(false);
    expect(result.message).toContain("permission");
  });
});
