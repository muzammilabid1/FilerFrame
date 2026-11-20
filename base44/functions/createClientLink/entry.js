import { handleEndpoint } from "../../shared/http.js";
import { createLinkInput } from "../../shared/schemas.js";
import { readableRecord } from "../../shared/staff-access.js";
import { issueLink } from "../../shared/portal.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: createLinkInput,
    staff: true,
    handler: async (base44, data) => {
      await readableRecord(base44, "DocRequest", data.requestId, data.demoMode);
      return issueLink(base44.asServiceRole, data);
    },
  });
}
