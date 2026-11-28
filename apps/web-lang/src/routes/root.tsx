import { HeadContent, Outlet, createRootRoute } from "@tanstack/react-router";

import { Navbar } from "@/components/navbar";
import { RouteError, RouteNotFound } from "@/components/error-pages";

export const rootRoute = createRootRoute({
  component: RootLayout,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function RootLayout() {
  return (
    <>
      <HeadContent />
      <Navbar />
      <div data-layout-container className="min-h-[var(--page-min-h)] bg-white">
        <Outlet />
      </div>
    </>
  );
}
