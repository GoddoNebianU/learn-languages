import { Outlet, createRoute } from "@tanstack/react-router";

import { PageLayout } from "@/components/page-layout";
import { rootRoute } from "@/routes/root";

/** 居中卡片布局（max-w-2xl）：公开资料页与 profile 重定向。 */
export const authLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_auth",
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <PageLayout variant="centered-card">
      <Outlet />
    </PageLayout>
  );
}
