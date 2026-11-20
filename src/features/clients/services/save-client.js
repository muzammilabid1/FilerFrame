export function clientSaveErrorMessage(error) {
  const message = error?.data?.message || error?.response?.data?.message || error?.message || "";
  if (/Entity schema \S+ not found in app/i.test(message)) {
    return "The database is missing the client data setup. Check the local PostgreSQL migration before trying again.";
  }
  return "Could not save the client. Your entries are still here. Please try again.";
}

export async function saveClient(payload, clientId, { clients, logActivity }) {
  const record = clientId
    ? await clients.update(clientId, payload)
    : await clients.create({ ...payload, date_added: new Date().toISOString().slice(0, 10) });

  let activityError = null;
  try {
    await logActivity({
      action: clientId ? "Client profile updated" : "New client added",
      detail: clientId ? payload.name : `${payload.name} · ${payload.client_type}`,
      entity_type: "client",
      entity_id: clientId || record.id,
      client_id: clientId || record.id,
      client_name: payload.name,
    });
  } catch (error) {
    activityError = error;
  }

  return { record, activityError };
}
