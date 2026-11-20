import { handleEndpoint } from "../../shared/http.js";
import { answersInput } from "../../shared/schemas.js";
import { saveAnswers } from "../../shared/portal.js";
export default async function (request) {
  return handleEndpoint(request, {
    schema: answersInput,
    handler: (base44, data) => saveAnswers(base44.asServiceRole, data.token, data.answers),
  });
}
