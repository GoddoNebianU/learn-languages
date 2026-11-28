import { Hono } from "hono";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";
import type { AuthInstance } from "@/modules/auth/auth";
import { createAiServices } from "@/modules/ai/services";
import { configureLanguagesDb } from "./db";
import { configureLanguagesAi } from "./ai";
import { configureLanguagesAuth } from "./auth-runtime";
import { languageContextMiddleware } from "./context";
import { createActionRoutes } from "./actions/routes";
import { createDeckRoutes } from "./domains/deck/routes";
import { createCardRoutes } from "./domains/card/routes";
import {
  getAllCourses,
  getChapters,
  getChapterItem,
  getChapterItems,
  getChapterVocabulary,
  getCourse,
  searchCourses,
} from "./domains/course/course-data";

export interface LanguagesRoutesDeps {
  env: ServerEnv;
  logger: Logger;
  auth: AuthInstance;
}

/**
 * lang.lernu.cc 的 API 组合根。
 * 业务域通过 action registry + `/api/v1/*` REST 暴露；SSE explain 仍由 AI 路由提供。
 */
export function createLanguagesRoutes({
  env,
  logger,
  auth,
}: LanguagesRoutesDeps) {
  configureLanguagesDb(env.DATABASE_URL);
  configureLanguagesAi(createAiServices({ env, logger }));
  configureLanguagesAuth(auth);

  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", languageContextMiddleware());

  app.get("/api/lang/health", (c) =>
    c.json({
      ok: true,
      service: "lernu-languages",
      environment: env.NODE_ENV,
    }),
  );

  app.route("/api/lang/actions", createActionRoutes({ logger }));
  app.route("/api/v1/decks", createDeckRoutes());
  app.route("/api/v1/cards", createCardRoutes());

  app.get("/api/lang/capabilities", (c) =>
    c.json({
      signup: env.ENABLE_SIGNUP,
      userProfile: env.ENABLE_USER_PROFILE,
      social: env.ENABLE_SOCIAL,
      email: env.ENABLE_EMAIL,
    }),
  );

  app.get("/api/lang/courses", (c) => c.json({ courses: getAllCourses() }));

  app.get("/api/lang/courses/search", (c) => {
    const query = c.req.query("q") ?? "";
    return c.json({ courses: searchCourses(query) });
  });

  app.get("/api/lang/courses/:courseId", (c) => {
    const course = getCourse(c.req.param("courseId"));
    if (!course) return c.json({ error: "Course not found" }, 404);
    return c.json({ course });
  });

  app.get("/api/lang/courses/:courseId/chapters", (c) => {
    const chapters = getChapters(c.req.param("courseId"));
    if (chapters.length === 0)
      return c.json({ error: "Course not found" }, 404);
    return c.json({ chapters });
  });

  app.get("/api/lang/courses/:courseId/chapters/:chapterId/items", (c) =>
    c.json({
      items: getChapterItems(c.req.param("courseId"), c.req.param("chapterId")),
    }),
  );

  app.get("/api/lang/courses/:courseId/chapters/:chapterId/vocabulary", (c) =>
    c.json({
      vocabulary: getChapterVocabulary(
        c.req.param("courseId"),
        c.req.param("chapterId"),
      ),
    }),
  );

  app.get("/api/lang/courses/:courseId/items/:itemId", (c) => {
    const item = getChapterItem(c.req.param("courseId"), c.req.param("itemId"));
    if (!item) return c.json({ error: "Lesson item not found" }, 404);
    return c.json({ item });
  });

  logger.debug("languages routes composed");
  return app;
}
