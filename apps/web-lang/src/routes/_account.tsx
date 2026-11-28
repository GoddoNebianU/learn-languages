import { Outlet, createRoute } from "@tanstack/react-router";

import { PageLayout } from "@/components/page-layout";
import { rootRoute } from "@/routes/root";

/** 旧 `(account)` 路由组：全宽（Container 7xl）账号 / 设置页外壳。 */
export const accountLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_account",
  component: AccountLayout,
});

function AccountLayout() {
  return (
    <PageLayout variant="full-width">
      <Outlet />
    </PageLayout>
  );
}
