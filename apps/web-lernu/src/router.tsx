import { createRouter } from "@tanstack/react-router";

import { forgotPasswordRoute } from "@/routes/forgot-password";
import { indexRoute } from "@/routes/index";
import { loginRoute } from "@/routes/login";
import { logoutRoute } from "@/routes/logout";
import { resetPasswordRoute } from "@/routes/reset-password";
import { rootRoute } from "@/routes/root";
import { signupRoute } from "@/routes/signup";

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  logoutRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
