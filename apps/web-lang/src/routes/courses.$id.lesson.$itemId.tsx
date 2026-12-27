import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";

const LessonPage = lazyRouteComponent(
  () => import("@/features/lesson/components/lesson-page"),
  "LessonPage"
);

export const lessonRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "courses/$id/lesson/$itemId",
  component: LessonRoute,
});

function LessonRoute() {
  const { id, itemId } = lessonRoute.useParams();
  return <LessonPage courseId={id} itemId={itemId} />;
}
