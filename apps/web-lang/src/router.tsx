import { createRouter } from "@tanstack/react-router";

import { accountLayoutRoute } from "@/routes/_account";
import { authLayoutRoute } from "@/routes/_auth";
import { learnLayoutRoute } from "@/routes/_learn";
import { alphabetRoute } from "@/routes/alphabet";
import { apiDocsRoute } from "@/routes/api-docs";
import { grammarChapterRoute } from "@/routes/grammar.chapter";
import { grammarLanguageRoute } from "@/routes/grammar.language";
import { grammarRoute } from "@/routes/grammar";
import { indexRoute } from "@/routes/index";
import { courseDetailRoute } from "@/routes/courses.$id";
import { lessonRoute } from "@/routes/courses.$id.lesson.$itemId";
import { coursesRoute } from "@/routes/courses";
import { deckDetailRoute } from "@/routes/decks.$deckId";
import { decksRoute } from "@/routes/decks";
import { dictionaryRoute } from "@/routes/dictionary";
import { forgotPasswordRoute } from "@/routes/forgot-password";
import { loginRoute } from "@/routes/login";
import { logoutRoute } from "@/routes/logout";
import { memorizeRoute } from "@/routes/memorize";
import { exploreRoute, favoritesRoute, profileRoute } from "@/routes/pending";
import { resetPasswordRoute } from "@/routes/reset-password";
import { signupRoute } from "@/routes/signup";
import { textSpeakerRoute } from "@/routes/text-speaker";
import { translatorRoute } from "@/routes/translator";
import { userProfileRoute } from "@/routes/users.$username";
import { rootRoute } from "@/routes/root";
import { settingsApiKeysRoute } from "@/routes/settings.api-keys";
import { settingsAppearanceRoute } from "@/routes/settings.appearance";
import { settingsIndexRoute } from "@/routes/settings.index";
import { settingsLearningRoute } from "@/routes/settings.learning";
import { settingsProfileRoute } from "@/routes/settings.profile";
import { settingsRoute } from "@/routes/settings";
import { settingsSecurityRoute } from "@/routes/settings.security";
import { settingsUsageRoute } from "@/routes/settings.usage";
import { srtPlayerRoute } from "@/routes/srt-player";

const learnRoutes = learnLayoutRoute.addChildren([
  grammarRoute,
  grammarLanguageRoute,
  grammarChapterRoute,
  alphabetRoute,
  srtPlayerRoute,
  decksRoute,
  deckDetailRoute,
  memorizeRoute,
  dictionaryRoute,
  translatorRoute,
  textSpeakerRoute,
  coursesRoute,
  courseDetailRoute,
  lessonRoute,
  exploreRoute,
  favoritesRoute,
]);

const settingsRoutes = settingsRoute.addChildren([
  settingsIndexRoute,
  settingsProfileRoute,
  settingsAppearanceRoute,
  settingsLearningRoute,
  settingsSecurityRoute,
  settingsUsageRoute,
  settingsApiKeysRoute,
]);

const accountRoutes = accountLayoutRoute.addChildren([apiDocsRoute, settingsRoutes]);

const profileRoutes = authLayoutRoute.addChildren([profileRoute, userProfileRoute]);

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  logoutRoute,
  learnRoutes,
  accountRoutes,
  profileRoutes,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
