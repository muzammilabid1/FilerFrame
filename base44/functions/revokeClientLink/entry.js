import { handleEndpoint } from "../../shared/http.js";
import { revokeLinkInput } from "../../shared/schemas.js";
import { readableRecord } from "../../shared/staff-access.js";
import { revokeLink } from "../../shared/portal.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: revokeLinkInput,
    staff: true,
    handler: async (base44, data) => {
      if (data.linkId) {
        const link = await readableRecord(base44, "ClientLink", data.linkId, data.demoMode);
        await readableRecord(base44, "DocRequest", link.request_id, data.demoMode);
      } else await readableRecord(base44, "DocRequest", data.requestId, data.demoMode);
      return revokeLink(base44.asServiceRole, data);
    },
  });
}
