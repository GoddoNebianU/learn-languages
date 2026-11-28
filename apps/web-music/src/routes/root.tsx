import { createRootRoute, Outlet } from "@tanstack/react-router";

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
      <Navbar />
      <main className="min-h-[var(--page-min-h)] bg-background-secondary">
        <Outlet />
      </main>
    </>
  );
}
