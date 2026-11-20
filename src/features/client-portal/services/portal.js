async function readResult(response) {
  const result = await response.json().catch(() => ({}));
  return response.ok ? result : { ...result, ok: false };
}

export const createClientLink = ({ data }) =>
  fetch("/api/portal/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).then(readResult);

export const revokeClientLink = ({ data }) =>
  fetch(`/api/portal/links/${encodeURIComponent(data.linkId)}`, { method: "DELETE" }).then(readResult);

export const getClientPortal = ({ data }) =>
  fetch("/api/portal", {
    headers: { "X-Portal-Token": data.token },
    cache: "no-store",
  }).then(readResult);

export const requestPortalCode = ({ data }) =>
  fetch("/api/portal/verification/request", {
    method: "POST",
    headers: { "X-Portal-Token": data.token },
    cache: "no-store",
  }).then(readResult);

export const verifyPortalCode = ({ data }) =>
  fetch("/api/portal/verification/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Portal-Token": data.token },
    body: JSON.stringify({ code: data.code }),
  }).then(readResult);

export const saveClientAnswers = ({ data }) =>
  fetch("/api/portal/answers", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Portal-Token": data.token },
    body: JSON.stringify({ answers: data.answers }),
  }).then(readResult);

export const submitClientUpload = ({ data }) =>
  fetch("/api/portal/upload", {
    method: "POST",
    headers: {
      "Content-Type": data.file.type,
      "X-Portal-Token": data.token,
      "X-Item-Label": encodeURIComponent(data.itemLabel),
      "X-File-Name": encodeURIComponent(data.file.name),
    },
    body: data.file,
  }).then(readResult);
