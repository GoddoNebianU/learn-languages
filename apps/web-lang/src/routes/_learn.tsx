import { Outlet, createRoute } from "@tanstack/react-router";

import { PageLayout } from "@/components/page-layout";
import { rootRoute } from "@/routes/root";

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
