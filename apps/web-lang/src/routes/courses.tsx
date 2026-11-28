import { createRoute } from "@tanstack/react-router";

import { useSession } from "@/lib/queries";
import { learnLayoutRoute } from "@/routes/_learn";
import { CoursesClient } from "@/features/courses/components/courses-client";

export const coursesRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "courses",
  component: CoursesPage,
});

function CoursesPage() {
  const session = useSession();
  return <CoursesClient isLoggedIn={session.user !== null} />;
}
