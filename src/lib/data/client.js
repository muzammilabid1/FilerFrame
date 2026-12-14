async function request(path, init) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      body.error || body.message || "The request could not be completed. Please try again.",
    );
    error.status = response.status;
    throw error;
  }
  return body;
}

function createEntityClient(resource) {
  const collectionPath = `/api/data/${encodeURIComponent(resource)}`;
  const recordPath = (id) => `${collectionPath}/${encodeURIComponent(id)}`;
  const api = {
    filter: (query = {}, options = {}) =>
      request(collectionPath, {
        method: "POST",
        body: JSON.stringify({ operation: "filter", query, options }),
      }),
    get: (id) => request(recordPath(id)),
    create: (data) =>
      request(collectionPath, { method: "POST", body: JSON.stringify({ operation: "create", data }) }),
    update: (id, data) => request(recordPath(id), { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id) => request(recordPath(id), { method: "DELETE" }),
    bulkCreate: (records) => Promise.all(records.map((record) => api.create(record))),
  };
  return api;
}

export const db = {
  clients: createEntityClient("clients"),
  cases: createEntityClient("cases"),
  tasks: createEntityClient("tasks"),
  requests: createEntityClient("requests"),
  documents: createEntityClient("documents"),
  notices: createEntityClient("notices"),
  deadlines: createEntityClient("deadlines"),
  messages: createEntityClient("messages"),
  reminderLogs: createEntityClient("reminderLogs"),
  reminderContacts: {
    log: (data) =>
      request("/api/reminders/contact", {
        method: "POST",
        body: JSON.stringify({ operation: "log", data }),
      }),
    undo: (data) =>
      request("/api/reminders/contact", {
        method: "POST",
        body: JSON.stringify({ operation: "undo", ...data }),
      }),
  },
  reconciliations: createEntityClient("reconciliations"),
  financials: createEntityClient("financials"),
  activity: createEntityClient("activity"),
  firm: createEntityClient("firm"),
  links: createEntityClient("links"),
  portalAccessLogs: createEntityClient("portalAccessLogs"),
};
