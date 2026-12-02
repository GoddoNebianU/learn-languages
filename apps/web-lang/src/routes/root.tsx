import { HeadContent, Outlet, createRootRoute, useLocation } from "@tanstack/react-router";

import { Navbar } from "@/components/navbar";
import { RouteError, RouteNotFound } from "@/components/error-pages";

export const rootRoute = createRootRoute({
  component: RootLayout,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

/** 认证页使用自己的全屏布局，不渲染站点导航栏。 */
const AUTH_PATHS = new Set(["/login", "/signup", "/forgot-password", "/reset-password", "/logout"]);

function RootLayout() {
  const { pathname } = useLocation();
  const isAuthPage = AUTH_PATHS.has(pathname);

  if (isAuthPage) {
    return (
      <>
        <HeadContent />
        <Outlet />
      </>
    );
  }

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
