import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { aliasHints, specFor } from "@/lib/extraction";

export const getServerInfo = createServerFn({ method: "GET" }).handler(async () => ({
  renderedAt: new Date().toISOString(),
}));

// Structured output the extractor must return. The model may only report values
// it can actually see in the file.
const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    document_type: { type: "string" },
    unsupported: { type: "boolean" },
    notes: { type: "string" },
    fields: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          confidence: { type: "string", enum: ["High", "Medium", "Low"] },
          source_page: { type: "string" },
        },
        required: ["label", "value", "confidence"],
      },
    },
  },
  required: ["document_type", "fields"],
};

const buildPrompt = (doc) => {
  const spec = specFor(doc.doc_type);
  const hints = aliasHints(doc.doc_type);
  return `You are reading ONE document uploaded to a demonstration tax practice portal in Pakistan.
The lawyer filed it under the label "${doc.doc_type || "Supporting document"}".

Read the attached file itself. Report ONLY values that are visibly printed in it.

Return ONE entry for EVERY required label below, using these exact labels.
A label may be printed under a different wording:
${hints.map((hint) => `- ${hint.label}${hint.aliases.length ? ` (may appear as: ${hint.aliases.join(", ")})` : ""}`).join("\n")}

Useful additional labels, only when clearly present:
${spec.optional.map((label) => `- ${label}`).join("\n")}

Rules:
1. Never invent, infer, round or "fill in" a value.
2. If a required value is not printed on the document, still return that label with an EMPTY value string ("") and confidence "Low". Never omit a required label and never guess.
3. A missing amount is not zero. Return "" rather than 0 when nothing is printed.
4. Keep figures exactly as printed, including the currency (for example "PKR 4,850,000"). Keep dates as printed.
5. Tax year and tax period are separate ideas: report the year of assessment printed on the document as "Tax Year" and a payroll/deduction period as "Period Covered" only when such a label exists.
6. confidence: "High" = clearly printed and legible; "Medium" = partly legible or only implied by the layout; "Low" = uncertain or absent.
7. source_page: where you read the value, for example "page 1" or "header". Omit when unknown.
8. Set document_type to the type you actually see. If it clearly differs from the lawyer's label, still report what you see.
9. If the file cannot be read as a document at all (blank, corrupt, not a financial document), set unsupported to true and return an empty fields array.
10. Do not give legal advice and do not add commentary to values. A human lawyer reviews every field afterwards.`;
};

// Reads the actual private file through a short-lived signed URL, so the file is
// never exposed publicly, and returns structured fields for human review.
export const extractDocument = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      documentId: z.string().min(1).max(64),
      demoMode: z.enum(["firm", "solo"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;

    let doc;
    try {
      doc = await service.entities.Document.get(data.documentId);
    } catch (error) {
      if (error?.status === 404) {
        return { ok: false, code: "NOT_FOUND", error: "This document could not be found." };
      }
      throw error;
    }

    if (!doc) return { ok: false, code: "NOT_FOUND", error: "This document could not be found." };
    if (doc.demo_mode && doc.demo_mode !== data.demoMode) {
      return {
        ok: false,
        code: "MODE_MISMATCH",
        error: "This document belongs to the other demonstration dataset.",
      };
    }
    if (!doc.file_uri) {
      return {
        ok: false,
        code: "NO_FILE",
        error: "No uploaded file is attached to this document, so there is nothing to read.",
      };
    }

    let signedUrl;
    try {
      const signed = await service.integrations.Core.CreateFileSignedUrl({
        file_uri: doc.file_uri,
        expires_in: 600,
      });
      signedUrl = signed?.signed_url;
    } catch (error) {
      return {
        ok: false,
        code: "SIGNING_FAILED",
        error: "The stored file could not be opened for reading.",
        detail: String(error?.message || error),
      };
    }
    if (!signedUrl) {
      return { ok: false, code: "SIGNING_FAILED", error: "The stored file could not be opened for reading." };
    }

    let result;
    try {
      result = await service.integrations.Core.InvokeLLM({
        prompt: buildPrompt(doc),
        file_urls: [signedUrl],
        response_json_schema: EXTRACTION_SCHEMA,
      });
    } catch (error) {
      return {
        ok: false,
        code: "EXTRACTION_FAILED",
        error: "The document could not be read. Try a clearer copy, or review it manually.",
        detail: String(error?.message || error),
      };
    }

    const fields = Array.isArray(result?.fields) ? result.fields : [];
    const clean = fields
      .filter((field) => field && typeof field.label === "string" && field.label.trim())
      .slice(0, 40)
      .map((field) => ({
        label: String(field.label).trim().slice(0, 80),
        value: String(field.value ?? "").trim().slice(0, 300),
        confidence: ["High", "Medium", "Low"].includes(field.confidence) ? field.confidence : "Low",
        source_page: String(field.source_page || "").trim().slice(0, 60),
      }));

    if (result?.unsupported) {
      return {
        ok: false,
        code: "UNSUPPORTED",
        error:
          "The file could not be read as a supported tax document. Nothing was extracted — review the file manually.",
        detail: String(result?.notes || "").slice(0, 300),
      };
    }

    return {
      ok: true,
      method: "Live AI",
      model: "automatic",
      detectedType: String(result?.document_type || "").slice(0, 120),
      notes: String(result?.notes || "").slice(0, 500),
      fields: clean,
      missing: clean.filter((field) => !field.value).length,
    };
  });