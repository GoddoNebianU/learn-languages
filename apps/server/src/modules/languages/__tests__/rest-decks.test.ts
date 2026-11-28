import { afterEach, describe, expect, it } from "bun:test";
import { Hono } from "hono";
import type { PrismaClient } from "@generated/languages/client";
import { setLanguagesPrismaForTests } from "../db";
import { hashApiKey } from "../domains/api-key/api-key-service";
import { createDeckRoutes } from "../domains/deck/routes";

const VALID_KEY = "ll_validkey";
const VALID_HASH = hashApiKey(VALID_KEY);

function createFakePrisma(): PrismaClient {
  const now = new Date("2026-01-02T03:04:05.000Z");
  const fake = {
    apiKey: {
      findUnique: async ({ where }: { where: { keyHash: string } }) => {
        if (where.keyHash !== VALID_HASH) return null;
        return {
          id: "key-1",
          userId: "u1",
          revokedAt: null,
          expiresAt: null,
        };
      },
      update: async () => ({}),
    },
    deck: {
      findMany: async () => [
        {
          id: 1,
          name: "French basics",
          desc: "",
          userId: "u1",
          visibility: "PUBLIC",
          createdAt: now,
          updatedAt: now,
          sortOrder: 0,
          _count: { cards: 3 },
        },
      ],
    },
  };
  return fake as unknown as PrismaClient;
}

function buildApp() {
  const app = new Hono();
  app.route("/api/v1/decks", createDeckRoutes());
  return app;
}

describe("REST /api/v1/decks", () => {
  afterEach(() => {
    setLanguagesPrismaForTests(null);
  });

  it("rejects a missing or invalid API key with 401", async () => {
    setLanguagesPrismaForTests(createFakePrisma());
    const app = buildApp();

    const missing = await app.request("/api/v1/decks");
    expect(missing.status).toBe(401);

    const invalid = await app.request("/api/v1/decks", {
      headers: { authorization: "Bearer ll_wrong" },
    });
    expect(invalid.status).toBe(401);
    expect(await invalid.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns decks for a valid key and serializes dates to ISO strings", async () => {
    setLanguagesPrismaForTests(createFakePrisma());
    const app = buildApp();

    const res = await app.request("/api/v1/decks", {
      headers: { authorization: `Bearer ${VALID_KEY}` },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      decks: Array<{ id: number; createdAt: string }>;
    };
    expect(body.decks).toHaveLength(1);
    expect(body.decks[0]?.id).toBe(1);
    expect(typeof body.decks[0]?.createdAt).toBe("string");
    expect(body.decks[0]?.createdAt).toBe("2026-01-02T03:04:05.000Z");
  });
});
