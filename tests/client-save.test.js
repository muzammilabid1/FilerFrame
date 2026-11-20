import test from "node:test";
import assert from "node:assert/strict";
import { clientSaveErrorMessage, saveClient } from "../src/features/clients/services/save-client.js";

const payload = { name: "Fictional Client", client_type: "Individual" };

test("a missing client schema rejects the save without recording a successful activity", async () => {
  const error = Object.assign(new Error("Entity schema DemoClient not found in app"), { status: 404 });
  let activityCalls = 0;
  await assert.rejects(
    saveClient(payload, undefined, {
      clients: {
        create: async () => {
          throw error;
        },
      },
      logActivity: async () => {
        activityCalls++;
      },
    }),
    (caught) => caught === error,
  );
  assert.equal(activityCalls, 0);
  assert.match(clientSaveErrorMessage(error), /database is missing the client data setup/);
});

test("an update failure is preserved and does not attempt to create a replacement client", async () => {
  const error = new Error("Permission denied");
  await assert.rejects(
    saveClient(payload, "client-1", {
      clients: {
        update: async (id) => {
          assert.equal(id, "client-1");
          throw error;
        },
      },
      logActivity: async () => assert.fail("Activity must only follow a successful write"),
    }),
    (caught) => caught === error,
  );
  assert.match(clientSaveErrorMessage(error), /Could not save the client/);
});

test("creating a client returns the persisted record even when activity storage is missing", async () => {
  const activityError = new Error("Entity schema ActivityLog not found in app");
  let writes = 0;
  const result = await saveClient(payload, undefined, {
    clients: {
      create: async (data) => {
        writes++;
        assert.match(data.date_added, /^\d{4}-\d{2}-\d{2}$/);
        assert.equal(data.name, payload.name);
        return { ...data, id: "new-client" };
      },
    },
    logActivity: async (entry) => {
      assert.equal(entry.entity_id, "new-client");
      assert.equal(entry.client_id, "new-client");
      throw activityError;
    },
  });
  assert.equal(writes, 1);
  assert.equal(result.record.id, "new-client");
  assert.equal(result.activityError, activityError);
});

test("editing preserves the client relationship and logs the successful update", async () => {
  const activities = [];
  const result = await saveClient(payload, "existing-client", {
    clients: {
      update: async (id, data) => {
        assert.equal(data, payload);
        assert.equal(data.date_added, undefined);
        return { ...data, id };
      },
    },
    logActivity: async (entry) => {
      activities.push(entry);
    },
  });
  assert.equal(result.activityError, null);
  assert.equal(activities.length, 1);
  assert.equal(activities[0].action, "Client profile updated");
  assert.equal(activities[0].client_id, "existing-client");
});

test("schema messages support SDK response shapes without mislabelling unrelated 404s", () => {
  for (const error of [
    { data: { message: "Entity schema DemoClient not found in app" } },
    { response: { data: { message: "Entity schema DemoClient not found in app" } } },
  ]) {
    assert.match(clientSaveErrorMessage(error), /local PostgreSQL migration/);
  }
  assert.match(clientSaveErrorMessage({ status: 404, message: "Record not found" }), /Could not save/);
  assert.match(clientSaveErrorMessage(null), /Your entries are still here/);
});
