import { Navigate, createRoute } from "@tanstack/react-router";

import { settingsRoute } from "@/routes/settings";

/** /settings → /settings/profile（与旧 app 一致）。 */
export const settingsIndexRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "/",
  component: SettingsIndexRedirect,
});

function SettingsIndexRedirect() {
  return <Navigate to="/settings/profile" replace />;
}
