import { Outlet, createRoute } from "@tanstack/react-router";

import { PageLayout } from "@/components/page-layout";
import { rootRoute } from "@/routes/root";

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
