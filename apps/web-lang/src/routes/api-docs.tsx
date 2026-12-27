import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { PageHeader } from "@/ui/page-header";
import { openApiSpec } from "@/pages/api-docs/openapi-spec";
import { accountLayoutRoute } from "@/routes/_account";

const SwaggerUI = lazyRouteComponent(() => import("@/pages/api-docs/swagger-ui"), "SwaggerUI");

export const apiDocsRoute = createRoute({
  getParentRoute: () => accountLayoutRoute,
  path: "api-docs",
  component: ApiDocsPage,
  head: () => ({
    meta: [{ title: "REST API | Learn Languages" }],
  }),
});

function ApiDocsPage() {
  return (
    <>
      <PageHeader
        title="REST API"
        subtitle="Interactive API documentation — click Authorize to try requests"
      />
      <div>
        <SwaggerUI spec={openApiSpec} />
      </div>
    </>
  );
}
