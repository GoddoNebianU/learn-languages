import { PageHeader } from "@/components/ui/PageHeader";
import { openApiSpec } from "./openapi-spec";
import { SwaggerUIClient } from "./SwaggerUIClient";

export default function ApiDocsPage() {
  return (
    <>
      <PageHeader
        title="REST API"
        subtitle="Interactive API documentation — click Authorize to try requests"
      />
      <div>
        <SwaggerUIClient spec={openApiSpec as object} />
      </div>
    </>
  );
}
