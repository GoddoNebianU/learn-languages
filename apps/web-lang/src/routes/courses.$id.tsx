import { createRoute } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";
import { CourseDetailPage } from "@/features/courses/components/course-detail-page";

export const courseDetailRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "courses/$id",
  component: CourseDetailRoute,
});

function CourseDetailRoute() {
  const { id } = courseDetailRoute.useParams();
  return <CourseDetailPage courseId={id} />;
}
