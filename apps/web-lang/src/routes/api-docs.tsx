import { createRoute } from "@tanstack/react-router";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { openApiSpec } from "@/pages/api-docs/openapi-spec";
import { SwaggerUI } from "@/pages/api-docs/swagger-ui";
import { accountLayoutRoute } from "@/routes/_account";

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
