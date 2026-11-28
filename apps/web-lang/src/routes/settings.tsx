import { Outlet, createRoute } from "@tanstack/react-router";

import { SettingsSidebar } from "@/components/settings/settings-sidebar";
import { accountLayoutRoute } from "@/routes/_account";

/** /settings 双栏外壳（左侧导航 + 右侧内容）。 */
export const settingsRoute = createRoute({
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
