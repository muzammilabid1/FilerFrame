import { handleEndpoint } from "../../shared/http.js";
import { uploadInput } from "../../shared/schemas.js";
import { submitFile } from "../../shared/portal.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: uploadInput,
    maxBytes: 7_500_000,
    handler: (base44, data) => submitFile(base44.asServiceRole, data.token, data),
  });
}
