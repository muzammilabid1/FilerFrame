const OPEN_REQUEST_STATUSES = new Set(["Sent", "Partially Submitted"]);

export function requestsForCase(requests = [], clientId, caseId) {
  return requests
    .filter(
      (request) => request.client_id === clientId && (caseId ? request.case_id === caseId : !request.case_id),
    )
    .sort((a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0));
}

export function firstOpenRequest(requests = []) {
  return requests.find((request) => OPEN_REQUEST_STATUSES.has(request.status)) || null;
}

export function outstandingRequestItems(request) {
  return (request?.items || [])
    .filter((item) => !["Received", "Not Applicable"].includes(item.status))
    .map((item) => item.label);
}
