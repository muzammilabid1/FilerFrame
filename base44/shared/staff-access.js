export async function readableRecord(base44, entity, id, mode) {
  // Read through the caller's entity rules before any elevated integration.
  const record = await base44.entities[entity].get(id);
  if (!record || (record.demo_mode || "firm") !== mode) {
    throw Object.assign(new Error("Record not found in this demo."), { status: 404 });
  }
  return record;
}
