import { z } from "npm:zod@4.6.6";
const id = z.string().min(1).max(64);
const demoMode = z.enum(["firm", "solo"]);
const token = z.string().regex(/^[a-f0-9]{64}$/);
export const extractionInput = z.object({ documentId: id, demoMode });
export const createLinkInput = z.object({
  requestId: id,
  demoMode,
  days: z.number().int().min(1).max(30).default(7),
});
export const revokeLinkInput = z
  .object({ linkId: id.optional(), requestId: id.optional(), demoMode })
  .refine((data) => data.linkId || data.requestId);
export const portalInput = z.object({ token });
export const answersInput = z.object({
  token,
  answers: z.array(z.object({ question: z.string().min(1).max(300), answer: z.string().max(2000) })).max(40),
});
export const uploadInput = z.object({
  token,
  itemLabel: z.string().min(1).max(120),
  filename: z.string().min(1).max(140),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(1).max(7_200_000),
});
