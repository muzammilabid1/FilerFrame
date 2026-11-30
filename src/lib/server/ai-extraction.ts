import { ApiError } from "@/lib/server/entity-service";
import { documentTable } from "@/lib/server/schema";
import { readPrivateFile } from "@/lib/server/private-storage";
import { store } from "@/lib/server/store";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const outputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    document_type: { type: "string" },
    unsupported: { type: "boolean" },
    notes: { type: "string" },
    fields: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          confidence: { type: "string", enum: ["High", "Medium", "Low"] },
          source_page: { type: "string" },
        },
        required: ["label", "value", "confidence", "source_page"],
      },
    },
  },
  required: ["document_type", "unsupported", "notes", "fields"],
};

function extractionPrompt(docType: string) {
  return `You are extracting information from ONE uploaded tax or financial document for a Pakistani tax practice. The lawyer's initial document label is "${docType || "Supporting document"}"; use it only as a hint. Read the actual document and decide its real type.\n\nCreate the field labels from the document itself. Return one field for each distinct, useful value that is visibly printed, using the printed heading when possible or a short accurate label when the document has no heading. Include relevant names, identifiers, dates, tax periods, amounts, rates, totals, and references. Keep separate values separate.\n\nRules:\n1. Never invent, infer, calculate, round, or fill a value. A blank or absent amount is not zero.\n2. Do not create expected-field labels for values that are not present. Return only fields you can actually point to in the document.\n3. Preserve numbers, currency, dates, tax year and tax period as printed. Do not combine a tax year with a tax period.\n4. Set confidence High for clearly legible text, Medium for partly legible text, and Low for uncertain text.\n5. Include a source page number when known.\n6. If the file is blank, corrupt, or unrelated to tax/finance, set unsupported true and return no fields. If any readable tax or financial information is present, extract it and set unsupported false.\n7. Do not provide legal advice. Every extracted value is a draft that a lawyer must review.`;
}

let nextGroqApiKeyIndex = 0;

function configuredGroqApiKeys() {
  const keys = [
    process.env.GROQ_API_KEY_1,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_API_KEY_3,
    process.env.GROQ_API_KEY_4,
    process.env.GROQ_API_KEY,
  ]
    .map((key) => key?.trim())
    .filter((key): key is string => !!key);

  return [...new Set(keys)];
}

async function requestGroqResult(
  apiKeys: readonly string[],
  model: string,
  content: Array<Record<string, unknown>>,
) {
  let limitedRetryAfter = 0;
  let rejectedKeys = 0;
  const startIndex = nextGroqApiKeyIndex % apiKeys.length;

  for (let offset = 0; offset < apiKeys.length; offset += 1) {
    const keyIndex = (startIndex + offset) % apiKeys.length;
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKeys[keyIndex]}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_completion_tokens: 6000,
        response_format: {
          type: "json_schema",
          json_schema: { name: "tax_document_extraction", strict: true, schema: outputSchema },
        },
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(120_000),
    });

    if (response.ok) {
      nextGroqApiKeyIndex = (keyIndex + 1) % apiKeys.length;
      const data = (await response.json()) as Record<string, any>;
      try {
        return JSON.parse(data.choices?.[0]?.message?.content || "") as Record<string, any>;
      } catch {
        throw new ApiError("The AI response could not be understood. Please try again.", 502);
      }
    }

    console.error("Document extraction provider returned HTTP", response.status);
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get("retry-after"));
      if (Number.isFinite(retryAfter) && retryAfter > limitedRetryAfter) limitedRetryAfter = retryAfter;
      continue;
    }
    if (response.status === 401 || response.status === 403) {
      rejectedKeys += 1;
      continue;
    }

    throw new ApiError("The document could not be read. Try a clearer copy, or review it manually.", 502);
  }

  if (limitedRetryAfter > 0)
    throw new ApiError(
      `All configured Groq projects are currently rate-limited. Wait about ${Math.ceil(limitedRetryAfter)} seconds, then try again. Your uploaded file is still saved.`,
      429,
    );
  if (rejectedKeys === apiKeys.length)
    throw new ApiError(
      "Groq rejected all configured API keys. Check GROQ_API_KEY_1 through GROQ_API_KEY_4 on the server.",
      503,
    );
  throw new ApiError(
    "Groq has reached a request or token limit for the configured projects. Check the Groq Console limits and reset time, then try again. Your uploaded file is still saved.",
    429,
  );
}

async function readPdfText(bytes: Uint8Array) {
  const task = getDocument({ data: bytes, useSystemFonts: true });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean)
        .join(" ");
      if (text.trim()) pages.push(`[Page ${pageNumber}]\n${text.trim()}`);
    }
    return pages.join("\n\n").slice(0, 80_000);
  } finally {
    // Worker cleanup must not turn successfully extracted PDF text into a
    // user-facing parse failure if the worker has already shut itself down.
    await task.destroy().catch(() => undefined);
  }
}

export async function extractStoredDocument(workspaceId: string, documentId: string) {
  const doc = await store.selectOne(documentTable, {
    where: { id: documentId, workspace_id: workspaceId },
    select: { id: true, name: true, doc_type: true, file_uri: true },
  });
  if (!doc) throw new ApiError("This document could not be found.", 404);
  if (!doc.file_uri) throw new ApiError("No uploaded file is attached to this document.", 400);
  const apiKeys = configuredGroqApiKeys();
  if (!apiKeys.length)
    throw new ApiError(
      "AI extraction is not configured. Add GROQ_API_KEY_1 or GROQ_API_KEY to the server environment.",
      503,
    );

  const { stored, bytes } = await readPrivateFile(workspaceId, doc.file_uri);
  let content: Array<Record<string, unknown>>;
  if (stored.content_type === "application/pdf") {
    let pdfText: string;
    try {
      pdfText = await readPdfText(new Uint8Array(bytes));
    } catch (error) {
      console.error(
        "PDF text extraction failed",
        error instanceof Error ? error.name : "UnknownError",
        error instanceof Error ? error.message : "",
      );
      throw new ApiError(
        "This PDF could not be opened. Try another copy or upload its pages as images.",
        422,
      );
    }
    if (!pdfText)
      throw new ApiError(
        "This PDF has no selectable text. For AI extraction, upload the page as an image or use a text-based PDF.",
        422,
      );
    content = [
      {
        type: "text",
        text: `${extractionPrompt(doc.doc_type || "")}\n\nDocument text (page numbers are included):\n${pdfText}`,
      },
    ];
  } else {
    const base64 = Buffer.from(bytes).toString("base64");
    content = [
      { type: "text", text: extractionPrompt(doc.doc_type || "") },
      {
        type: "image_url",
        image_url: { url: `data:${stored.content_type};base64,${base64}` },
      },
    ];
  }
  const model = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";
  let result = await requestGroqResult(apiKeys, model, content);
  let rawFields: Array<Record<string, unknown>> = Array.isArray(result.fields) ? result.fields : [];
  if (rawFields.length === 0) {
    result = await requestGroqResult(apiKeys, model, [
      ...content,
      {
        type: "text",
        text: "Re-check the document. It may be an unfamiliar tax or financial document. Extract every clearly visible printed label and value. Set unsupported=true only if the content is blank, unreadable, or has no tax or financial information. Never guess. If it is readable but there are no extractable values, return an empty fields array.",
      },
    ]);
    rawFields = Array.isArray(result.fields) ? result.fields : [];
  }
  if (rawFields.length === 0)
    throw new ApiError(
      "AI could not identify any extractable values in this readable document. Try a clearer copy or upload its pages as images.",
      422,
    );
  const fields = rawFields
    .filter(
      (field: Record<string, unknown>) => field && typeof field.label === "string" && field.label.trim(),
    )
    .slice(0, 40)
    .map((field: Record<string, unknown>) => ({
      label: String(field.label).trim().slice(0, 80),
      value: String(field.value ?? "")
        .trim()
        .slice(0, 300),
      confidence: ["High", "Medium", "Low"].includes(String(field.confidence))
        ? String(field.confidence)
        : "Low",
      source_page: String(field.source_page || "")
        .trim()
        .slice(0, 60),
    }));
  return {
    ok: true,
    method: "Live AI",
    model,
    detectedType: String(result.document_type || "").slice(0, 120),
    notes: String(result.notes || "").slice(0, 500),
    fields,
    missing: fields.filter((field) => !field.value).length,
  };
}
