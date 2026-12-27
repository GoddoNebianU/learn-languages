import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createApp } from "./src/app";
import { loadEnv } from "./src/env";
import { getDb, disconnectDb } from "./src/db";

// This runner receives a fresh database from scripts/e2e.sh.
const database = Bun.env.E2E_DATABASE_URL;
assert(database && new URL(database).hostname === "127.0.0.1");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch: () => new Response(null, { status: 503 }),
});
const origin = server.url.origin;
let modelCalls = 0;
const model = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch() {
    modelCalls++;
    return Response.json({ choices: [{ message: { content: "French" } }] });
  },
});
const env = loadEnv({
  NODE_ENV: "test",
  DATABASE_URL: database,
  BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
  SMTP_HOST: "localhost",
  SMTP_USER: "test",
  SMTP_PASS: "test",
  SMTP_FROM: "test@example.org",
  LLM_API_KEY: "test",
  LLM_API_URL: model.url.href,
  RATE_LIMIT_DAILY_LIMIT: "1",
  LLM_MODEL_NAME: "test",
  TTS_API_KEY: "test",
  WEB_ROOT: resolve(import.meta.dir, "../web-lang/dist"),
});
let verification = "",
  reset = "";
const app = createApp({
  env,
  mail: {
    async verification(_, url) {
      verification = url;
    },
    async resetPassword(_, url) {
      reset = url;
    },
  },
});
server.reload({ fetch: app.fetch });
const browser = await chromium.launch();
const page = await browser.newPage({ baseURL: origin });
page.setDefaultTimeout(7000);
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.message));
const email = "reader@example.org";
const password = "ExamplePassword123!";
async function submit(path: string, values: string[], endpoint: string) {
  await page.goto(path);
  for (const [index, value] of values.entries())
    await page.locator("form input").nth(index).fill(value);
  const response = page.waitForResponse(
    (r) => r.url().endsWith(endpoint) && r.request().method() === "POST",
  );
  await page.locator('form button[type="submit"]').click();
  const result = await response;
  assert(result.ok(), `${endpoint} returned ${result.status()}`);
}
try {
  assert((await page.request.get("/readyz")).ok());
  const bad = await page.request.post("/api/forgot-password", { data: {} });
  assert.equal(bad.status(), 400);
  assert.equal(
    (await bad.json()).error.requestId,
    bad.headers()["x-request-id"],
  );
  await submit(
    "/signup",
    ["Test Reader", "reader", email, password, password],
    "/sign-up/email",
  );
  assert(verification.startsWith(origin));
  const unverified = await page.request.post("/api/auth/sign-in/email", {
    data: { email, password },
    headers: { origin },
  });
  assert.equal(unverified.status(), 403);
  assert.equal((await unverified.json()).code, "EMAIL_NOT_VERIFIED");
  await page.goto(verification);
  assert.equal(
    (await (await page.request.get("/api/session")).json()).user.email,
    email,
  );
  async function action(name: string, data: object = {}) {
    const response = await page.request.post("/api/lang/actions/" + name, {
      data,
    });
    assert(response.ok(), name);
    const body = await response.json();
    assert(body.success, name + ": " + body.message);
    return body.data;
  }
  const db = getDb();
  const reader = await db.user.findUniqueOrThrow({ where: { email } });
  await db.user.create({
    data: {
      id: "other",
      name: "Other",
      username: "other",
      email: "other@example.org",
    },
  });
  await action("updateOwnProfile", { bio: "Hello", displayUsername: "Reader" });
  await action("updateOwnProfile", { bio: "Updated" });
  assert.equal(
    (await action("getCurrentUserProfile")).displayUsername,
    "Reader",
  );
  assert.equal(
    (await action("getUserProfileByUsername", { username: reader.username }))
      .bio,
    "Updated",
  );
  assert.equal(
    (await action("toggleFollow", { targetUserId: "other" })).isFollowing,
    true,
  );
  assert.equal(
    (await action("getFollowStatus", { targetUserId: "other" })).followersCount,
    1,
  );
  assert.equal(
    (
      await action("getFollowList", {
        username: "other",
        direction: "followers",
      })
    ).users[0].id,
    reader.id,
  );
  assert.equal(
    (
      await action("getFollowList", {
        username: reader.username,
        direction: "following",
      })
    ).users[0].id,
    "other",
  );
  assert.equal(
    await action("genLanguage", { text: "bonjour", userId: "other" }),
    "French",
  );
  assert.equal((await action("getUsage", { userId: "other" })).used, 1);
  assert.equal(await action("genLanguage", { text: "bonjour" }), "French");
  const limited = await page.request.post("/api/lang/actions/translateText", {
    data: { sourceText: "bonjour", targetLanguage: "English", userId: "other" },
  });
  assert.equal((await limited.json()).code, "RATE_LIMITED");
  assert.equal(modelCalls, 1);
  const { deckId } = await action("createDeck", {
    name: "Test deck",
    visibility: "PUBLIC",
  });
  const meanings = ["first", "second"].map((definition) => ({
    definition,
    partOfSpeech: null,
    examples: [{ example: definition + " example" }],
  }));
  const { cardId } = await action("createCard", {
    deckId,
    word: "bonjour",
    queryLang: "French",
    meanings,
  });
  await action("updateCard", { cardId, meanings: meanings.toReversed() });
  const pageData = await action("getCardsByDeckId", { deckId });
  assert.equal(pageData.total, 1);
  assert.deepEqual(
    pageData.cards[0].meanings.map(
      (m: { examples: { example: string }[] }) => m.examples[0]?.example,
    ),
    ["second example", "first example"],
  );
  await action("updateCard", { cardId, hidden: true });
  assert.equal((await action("getCardsByDeckId", { deckId })).total, 0);
  const hidden = await action("getCardsByDeckId", {
    deckId,
    includeHidden: true,
  });
  assert.equal(hidden.cards[0].queryLang, "French");
  assert.equal(hidden.cards[0].meanings.length, 2);
  await action("toggleDeckFavorite", { deckId });
  assert.equal(
    (await action("getPublicDecks", { query: "test" }))[0].isFavorited,
    true,
  );
  await page.goto("/decks");
  await page.getByText("Test deck", { exact: true }).first().waitFor();
  await page.goto("/courses/uyghur2/lesson/l01");
  const image = page.locator('img[src*="illustrations"]').first();
  await image.scrollIntoViewIfNeeded();
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await page.getByRole("button", { name: "Mark as Complete" }).click();
  const completed = page.getByText("Completed", { exact: true }).first();
  await completed.waitFor();
  await page.reload();
  await completed.waitFor();
  for (const [courseId, count] of [
    ["uyghur2", 1],
    ["french", 0],
  ] as const) {
    const response = await page.request.post(
      "/api/lang/actions/getCourseProgress",
      { data: { courseId } },
    );
    assert.equal((await response.json()).data.completedItems, count);
  }
  await page.goto("/grammar/uyghur/overview");
  await page
    .getByText(/00 · 总览/)
    .first()
    .waitFor();
  assert((await page.request.post("/api/logout")).ok());
  assert.equal(
    (await (await page.request.get("/api/session")).json()).user,
    null,
  );
  const denied = await page.request.post("/api/lang/actions/getCardsByDeckId", {
    data: { deckId, includeHidden: true },
  });
  assert.equal((await denied.json()).success, false);
  assert.equal((await action("getPublicDecks"))[0].isFavorited, false);
  await submit("/forgot-password", [email], "/api/forgot-password");
  assert(reset.startsWith(origin));
  const next = password + "2";
  await submit(reset, [next, next], "/reset-password");
  await submit("/login?redirect=/courses", [email, next], "/sign-in/email");
  await page.waitForURL(origin + "/courses");
  await page.getByText("法语入门到中级").first().waitFor();
  assert.equal(
    (await action("getUserProfileStats", { userId: reader.id }))
      .completedLessonsCount,
    1,
  );
  await action("enrollCourse", { courseId: "french" });
  assert.equal(
    (await action("checkEnrollment", { courseId: "french" })).enrolled,
    true,
  );
  await action("unenrollCourse", { courseId: "french" });
  assert.equal(
    (await action("checkEnrollment", { courseId: "french" })).enrolled,
    false,
  );
  await page.goto("/settings/appearance");
  await page.getByRole("button", { name: "Blue", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Blue", exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("theme-preset")),
    "blue",
  );
  await page.getByRole("button", { name: "Switch language" }).first().click();
  await page.getByText("简体中文", { exact: true }).first().click();
  await page.locator('html[lang="zh-CN"]').waitFor();
  await action("deleteAccount");
  assert.equal(await db.user.count({ where: { id: reader.id } }), 0);
  assert.equal(await db.deck.count({ where: { userId: reader.id } }), 0);
  assert.equal(await db.card.count({ where: { deckId } }), 0);
  assert.equal(
    await db.aiActivityLog.count({ where: { userId: reader.id } }),
    0,
  );
  assert.equal(await db.follow.count(), 0);
  assert.equal(await db.user.count(), 1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS browser, auth, profile, follows, AI usage, decks, course progress and account deletion",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 320));
  throw error;
} finally {
  await browser.close();
  await model.stop(true);
  await server.stop(true);
  await disconnectDb();
}
