import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";

// Server functions for the guest client portal and for issuing its links.
// Guest functions validate a token before touching any record; staff functions
// require a signed-in caller. The service-role client is resolved per call so no
// credential ever reaches the browser.

const serviceOf = (context) => context.getBase44().asServiceRole;

export const createClientLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      requestId: z.string().min(1).max(64),
      demoMode: z.enum(["firm", "solo"]),
      days: z.number().int().min(1).max(30).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { issueLink, DEFAULT_LINK_DAYS } = await import("@/lib/portal.server");
    return issueLink(serviceOf(context), {
      requestId: data.requestId,
      demoMode: data.demoMode,
      days: data.days || DEFAULT_LINK_DAYS,
    });
  });

export const revokeClientLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      linkId: z.string().min(1).max(64).optional(),
      requestId: z.string().min(1).max(64).optional(),
      demoMode: z.enum(["firm", "solo"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const { revokeLink } = await import("@/lib/portal.server");
    if (!data.linkId && !data.requestId) return { ok: false, message: "Nothing to revoke." };
    return revokeLink(serviceOf(context), data);
  });

export const getClientPortal = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().min(40).max(90) }))
  .handler(async ({ data, context }) => {
    const { readPortal } = await import("@/lib/portal.server");
    return readPortal(serviceOf(context), data.token);
  });

export const saveClientAnswers = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: z.string().min(40).max(90),
      answers: z
        .array(z.object({ question: z.string().min(1).max(300), answer: z.string().max(2000) }))
        .max(40),
    }),
  )
  .handler(async ({ data, context }) => {
    const { saveAnswers } = await import("@/lib/portal.server");
    return saveAnswers(serviceOf(context), data.token, data.answers);
  });

export const submitClientUpload = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: z.string().min(40).max(90),
      itemLabel: z.string().min(1).max(120),
      filename: z.string().min(1).max(140),
      mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
      dataBase64: z.string().min(1).max(7_200_000),
    }),
  )
  .handler(async ({ data, context }) => {
    const { submitFile } = await import("@/lib/portal.server");
    return submitFile(serviceOf(context), data.token, data);
  });