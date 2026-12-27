import type { ComponentType } from "react";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/queries";
import { SettingsContent } from "@/components/settings/settings-content";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { Outlet, createRoute, lazyRouteComponent, Navigate } from "@tanstack/react-router";

import { SettingsSidebar } from "@/components/settings/settings-sidebar";
import { accountLayoutRoute } from "@/routes/_account";

/** /settings 双栏外壳（左侧导航 + 右侧内容）。 */
const settingsRoute = createRoute({
  getParentRoute: () => accountLayoutRoute,
  path: "settings",
  component: SettingsLayout,
});

function SettingsLayout() {
  return (
    <div className="flex flex-col gap-6 py-2 md:flex-row md:gap-10">
      <div className="md:w-60 md:shrink-0">
        <SettingsSidebar />
      </div>
      <main className="max-w-3xl min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}

function section<Path extends string>(
  path: Path,
  title: string,
  description: string,
  Page: ComponentType,
  requiresLogin = false
) {
  return createRoute({
    getParentRoute: () => settingsRoute,
    path,
    component: function Section() {
      const { user } = useSession();
      return (
        <SettingsContent title={t(title)} description={t(description)}>
          {requiresLogin && !user ? (
            <SignInPrompt
              message={t("settings.requireAuth")}
              label={t("settings.nav.signIn")}
              redirectPath={`/settings/${path}`}
            />
          ) : (
            <Page />
          )}
        </SettingsContent>
      );
    },
  });
}
export const settingsRoutes = settingsRoute.addChildren([
  createRoute({
    getParentRoute: () => settingsRoute,
    path: "/",
    component: () => <Navigate to="/settings/profile" replace />,
  }),
  section(
    "api-keys",
    "settings.apiKeys.title",
    "settings.apiKeys.subtitle",
    lazyRouteComponent(
      () => import("@/features/settings/components/api-keys-section"),
      "ApiKeysSection"
    ),
    true
  ),
  section(
    "appearance",
    "settings.sectionAppearance",
    "settings.sectionAppearanceDesc",
    lazyRouteComponent(() => import("@/pages/settings/appearance-section"), "AppearanceSection")
  ),
  section(
    "learning",
    "settings.sectionLearning",
    "settings.sectionLearningDesc",
    lazyRouteComponent(() => import("@/pages/settings/learning-section"), "LearningSection")
  ),
  section(
    "profile",
    "user_profile.edit.profileTitle",
    "user_profile.edit.profileDesc",
    lazyRouteComponent(
      () => import("@/features/settings/components/profile-section"),
      "ProfileSettingsForm"
    )
  ),
  section(
    "security",
    "user_profile.edit.securityTitle",
    "user_profile.edit.securityDesc",
    lazyRouteComponent(
      () => import("@/features/settings/components/security-section"),
      "SecuritySection"
    ),
    true
  ),
  section(
    "usage",
    "settings.sectionUsage",
    "settings.sectionUsageDesc",
    lazyRouteComponent(
      () => import("@/features/settings/components/usage-section"),
      "UsageSection"
    ),
    true
  ),
]);
