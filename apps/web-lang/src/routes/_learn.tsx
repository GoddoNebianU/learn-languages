import { Outlet, createRoute } from "@tanstack/react-router";

import { PageLayout } from "@/components/page-layout";
import { rootRoute } from "@/routes/root";

/** 旧 `(learn)` 路由组：max-w-6xl 学习页外壳。 */
export const learnLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_learn",
  component: LearnLayout,
});

function LearnLayout() {
  return (
    <PageLayout variant="lesson">
      <Outlet />
    </PageLayout>
  );
}
