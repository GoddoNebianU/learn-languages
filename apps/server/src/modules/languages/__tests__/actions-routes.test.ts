import { describe, expect, it } from "bun:test";
import { Hono } from "hono";
import type { Logger } from "@/lib/logger";
import { createActionRoutes } from "../actions/routes";
import { ACTION_HANDLERS } from "../actions/registry";

function fakeLogger(): Logger {
  const logger: Logger = {
    debug() {},
    info() {},
    warn() {},
    error() {},
    child() {
      return logger;
    },
  };
  return logger;
}

function buildApp() {
  const app = new Hono();
  app.route("/api/lang/actions", createActionRoutes({ logger: fakeLogger() }));
  return app;
}

function postJson(app: Hono, path: string, body: unknown) {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("action registry", () => {
  it("registers every action name", () => {
    expect(Object.keys(ACTION_HANDLERS)).toHaveLength(54);
    for (const name of [
      "createDeck",
      "getPublicDecks",
      "toggleDeckFavorite",
      "getUsage",
      "submitRating",
      "markLessonCompleted",
      "translateText",
      "genIPA",
      "synthesizeTts",
    ]) {
      expect(ACTION_HANDLERS[name]).toBeFunction();
    }
  });

  it("returns 404 JSON for an unknown action name", async () => {
    const res = await postJson(
      buildApp(),
      "/api/lang/actions/doesNotExist",
      {},
    );
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toEqual({ error: "Unknown action: doesNotExist" });
  });

  it("returns a failure ActionResult for an unauthenticated action", async () => {
    const res = await postJson(buildApp(), "/api/lang/actions/getMyDecks", {});
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ success: false, message: "Unauthorized" });
  });

  it("returns a failure ActionResult for unauthenticated usage", async () => {
    const res = await postJson(buildApp(), "/api/lang/actions/getUsage", {});
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ success: false, message: "Unauthorized" });
  });

  it("gates AI-backed actions behind authentication", async () => {
    const res = await postJson(buildApp(), "/api/lang/actions/translateText", {
      sourceText: "bonjour",
      targetLanguage: "English",
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      message: "Unauthorized",
      code: "UNAUTHORIZED",
    });
  });
});
