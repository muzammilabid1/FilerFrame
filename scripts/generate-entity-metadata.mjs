import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prettier from "prettier";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entityDir = path.join(root, "base44", "entities");
const entities = fs
  .readdirSync(entityDir)
  .filter((file) => file.endsWith(".jsonc"))
  .map((file) => JSON.parse(fs.readFileSync(path.join(entityDir, file), "utf8")));

const typeForField = (field) => {
  if (field.format === "date" || field.format === "date-time") return "DateTime";
  if (field.type === "string") return "String";
  if (field.type === "number") return "Float";
  if (field.type === "boolean") return "Boolean";
  return "Json";
};

const businessEntities = entities.filter((entity) => entity.name !== "User");
const fields = Object.fromEntries(
  businessEntities.map((entity) => [
    entity.name === "DemoClient" ? "Client" : entity.name,
    {
      id: "String",
      created_date: "DateTime",
      updated_date: "DateTime",
      workspace_id: "String",
      ...Object.fromEntries(
        Object.entries(entity.properties || {})
          .filter(
            ([name]) =>
              name !== "demo_mode" &&
              !(entity.name === "ClientLink" && name === "token") &&
              !(entity.name === "Document" && name === "file_url"),
          )
          .map(([name, field]) => [name, typeForField(field)]),
      ),
    },
  ]),
);
const required = Object.fromEntries(
  businessEntities.map((entity) => [
    entity.name === "DemoClient" ? "Client" : entity.name,
    entity.required || [],
  ]),
);
const output = path.join(root, "src", "lib", "server", "entity-fields.generated.ts");
fs.mkdirSync(path.dirname(output), { recursive: true });
const generated = `// Generated from base44/entities/*.jsonc by scripts/generate-entity-metadata.mjs.\nexport const entityFields = ${JSON.stringify(fields, null, 2)} as const;\nexport const entityRequired = ${JSON.stringify(required, null, 2)} as const;\n`;
fs.writeFileSync(output, await prettier.format(generated, { filepath: output }));
console.log(`Generated entity validation metadata from ${businessEntities.length} Base44 schemas.`);
