import { z } from "zod";

export const AiQuoteExtractionSchema = z.object({
  id: z.string().min(1),
  powerValue: z.number().finite().positive().nullable(),
  powerUnit: z.enum(["kW", "kVA"]).nullable(),
  powerRegime: z.enum(["COP", "PRP", "ESP"]).nullable(),
  powerSnippet: z.string().nullable(),
  priceValue: z.number().finite().positive().nullable(),
  currency: z.enum(["USD", "EUR"]).nullable(),
  priceSnippet: z.string().nullable(),
  deliveryDays: z.number().int().nonnegative().nullable(),
  deliverySnippet: z.string().nullable(),
  warrantyMonths: z.number().int().nonnegative().nullable(),
  warrantySnippet: z.string().nullable(),
});
export type AiQuoteExtraction = z.infer<typeof AiQuoteExtractionSchema>;

export const AiExtractionResponseSchema = z.object({
  quotes: z.array(AiQuoteExtractionSchema),
});
export type AiExtractionResponse = z.infer<typeof AiExtractionResponseSchema>;

export const AiDraftRefinementSchema = z.object({
  drafts: z.array(
    z.object({
      id: z.string().min(1),
      subject: z.string().min(1),
      body: z.string().min(1),
    }),
  ),
});
export type AiDraftRefinementResponse = z.infer<
  typeof AiDraftRefinementSchema
>;
