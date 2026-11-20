import { handleEndpoint } from "../../shared/http.js";
import { portalInput } from "../../shared/schemas.js";
import { readPortal } from "../../shared/portal.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: portalInput,
    handler: (base44, data) => readPortal(base44.asServiceRole, data.token),
  });
}
