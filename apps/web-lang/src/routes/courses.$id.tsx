import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";

const CourseDetailPage = lazyRouteComponent(
  () => import("@/features/courses/components/course-detail-page"),
  "CourseDetailPage"
);

export const courseDetailRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "courses/$id",
  component: CourseDetailRoute,
});

function CourseDetailRoute() {
  const { id } = courseDetailRoute.useParams();
  return <CourseDetailPage courseId={id} />;
}
