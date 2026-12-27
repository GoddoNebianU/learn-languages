import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { useSession } from "@/lib/queries";
import { learnLayoutRoute } from "@/routes/_learn";

const CoursesClient = lazyRouteComponent(
  () => import("@/features/courses/components/courses-client"),
  "CoursesClient"
);

export const coursesRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "courses",
  component: CoursesPage,
});

function CoursesPage() {
  const session = useSession();
  return <CoursesClient isLoggedIn={session.user !== null} />;
}
