import { handleEndpoint } from "../../shared/http.js";
import { extractionInput } from "../../shared/schemas.js";
import { readableRecord } from "../../shared/staff-access.js";
import { extractFile } from "../../shared/extract-document.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: extractionInput,
    staff: true,
    handler: async (base44, data) => {
      const doc = await readableRecord(base44, "Document", data.documentId, data.demoMode);
      return extractFile(base44.asServiceRole, doc);
    },
  });
}
