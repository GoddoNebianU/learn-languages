/** 纯重定向路由：/explore、/favorites、/profile。 */
import { Navigate, createRoute } from "@tanstack/react-router";

import { authLayoutRoute } from "@/routes/_auth";
import { learnLayoutRoute } from "@/routes/_learn";

export const exploreRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "explore",
  component: () => <Navigate to="/decks" replace />,
});

export const favoritesRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "favorites",
  component: () => <Navigate to="/decks" replace />,
});

export const profileRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "profile",
  component: () => <Navigate to="/settings/profile" replace />,
});
