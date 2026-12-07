import { z } from "zod";

export const AnalyzeModeSchema = z.enum(["deterministic", "ai_assisted"]);
export type AnalyzeMode = z.infer<typeof AnalyzeModeSchema>;

export const PowerUnitSchema = z.enum(["kW", "kVA", "UNKNOWN"]);
export type PowerUnit = z.infer<typeof PowerUnitSchema>;

export const PowerRegimeSchema = z.enum(["COP", "PRP", "ESP", "UNKNOWN"]);
export type PowerRegime = z.infer<typeof PowerRegimeSchema>;

export const CurrencySchema = z.enum(["USD", "EUR", "UNKNOWN"]);
export type Currency = z.infer<typeof CurrencySchema>;

/**
 * Every extracted datum must carry a literal source trail.
 * `rawSnippet` is expected to be an exact substring of the source quote.
 */
export function traceableSchema<T extends z.ZodType>(valueSchema: T) {
  return z.object({
    value: valueSchema,
    rawSnippet: z.string(),
    sourceId: z.string().min(1),
    sourceLabel: z.string().min(1),
    inheritedFrom: z.string().optional(),
  });
}

export type Traceable<T> = {
  value: T;
  rawSnippet: string;
  sourceId: string;
  sourceLabel: string;
  inheritedFrom?: string;
};

export const TraceableNumberSchema = traceableSchema(z.number().nullable());
export type TraceableNumber = z.infer<typeof TraceableNumberSchema>;

export const TraceableStringSchema = traceableSchema(z.string());
export type TraceableString = z.infer<typeof TraceableStringSchema>;

export const EvidenceSchema = z.object({
  field: z.string(),
  rawSnippet: z.string(),
  sourceId: z.string(),
  sourceLabel: z.string(),
  inheritedFrom: z.string().optional(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const ParsedQuoteSchema = z.object({
  id: z.string().min(1),
  supplierName: z.string().min(1),
  powerValue: TraceableNumberSchema,
  powerUnit: traceableSchema(PowerUnitSchema),
  powerRegime: traceableSchema(PowerRegimeSchema),
  priceOriginal: TraceableNumberSchema,
  currency: traceableSchema(CurrencySchema),
  deliveryDays: TraceableNumberSchema,
  warrantyMonths: TraceableNumberSchema,
  rawText: z.string().min(1),
  sourceEvidence: z.array(EvidenceSchema),
  copyOf: z.string().nullable(),
});
export type ParsedQuote = z.infer<typeof ParsedQuoteSchema>;

export const QuoteStatusSchema = z.enum([
  "COMPARABLE_BEST",
  "COMPARABLE_INCOMPLETE",
  "COMPARABLE_ALTERNATIVE",
  "NOT_COMPARABLE_POWER_UNIT",
  "NOT_COMPARABLE_POWER_REGIME",
  "NOT_COMPARABLE_MISSING_POWER",
  "NOT_COMPARABLE_MISSING_PRICE",
  "BELOW_MIN_POWER",
  "DUPLICATE",
]);
export type QuoteStatus = z.infer<typeof QuoteStatusSchema>;

export const EvaluatedQuoteSchema = ParsedQuoteSchema.extend({
  status: QuoteStatusSchema,
  statusReason: z.string(),
  fingerprint: z.string(),
  duplicateOf: z.string().nullable(),
  priceUsd: z.number().nullable(),
  isComparable: z.boolean(),
  isComplete: z.boolean(),
  awardable: z.boolean(),
  rank: z.number().int().positive().nullable(),
});
export type EvaluatedQuote = z.infer<typeof EvaluatedQuoteSchema>;

export const DuplicateSchema = z.object({
  quoteId: z.string(),
  duplicateOf: z.string(),
  rule: z.enum(["EXPLICIT_COPY_REFERENCE", "NORMALIZED_FINGERPRINT"]),
  fingerprint: z.string(),
  reason: z.string(),
});
export type Duplicate = z.infer<typeof DuplicateSchema>;

export const MissingFieldNameSchema = z.enum([
  "powerKwCop",
  "warrantyMonths",
  "deliveryDays",
  "priceOriginal",
  "currency",
]);
export type MissingFieldName = z.infer<typeof MissingFieldNameSchema>;

export const MissingFieldSchema = z.object({
  id: z.string(),
  quoteId: z.string(),
  field: MissingFieldNameSchema,
  label: z.string(),
  reason: z.string(),
  rawSnippet: z.string().nullable(),
  severity: z.enum(["BLOCKING", "INCOMPLETE"]),
});
export type MissingField = z.infer<typeof MissingFieldSchema>;

export const NormalizedPriceSchema = z.object({
  quoteId: z.string(),
  currency: CurrencySchema,
  originalAmount: z.number().nullable(),
  rateToUsd: z.number().nullable(),
  priceUsd: z.number().nullable(),
});
export type NormalizedPrice = z.infer<typeof NormalizedPriceSchema>;

export const RecommendationSchema = z.object({
  headline: z.string(),
  detail: z.string(),
  caveats: z.array(z.string()),
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const ComparisonSchema = z.object({
  request: z.object({
    minKwCop: z.number(),
    eurToUsdRate: z.number(),
  }),
  counts: z.object({
    totalQuotes: z.number().int().nonnegative(),
    comparableCount: z.number().int().nonnegative(),
    nonComparableCount: z.number().int().nonnegative(),
    duplicateCount: z.number().int().nonnegative(),
  }),
  normalizedPrices: z.array(NormalizedPriceSchema),
  comparableQuoteIds: z.array(z.string()),
  ranking: z.array(z.string()),
  excluded: z.array(
    z.object({
      quoteId: z.string(),
      status: QuoteStatusSchema,
      reason: z.string(),
    }),
  ),
  winnerId: z.string().nullable(),
  recommendation: RecommendationSchema,
});
export type Comparison = z.infer<typeof ComparisonSchema>;

export const AuditStepSchema = z.enum([
  "EXTRACTION",
  "DEDUPLICATION",
  "VALIDATION",
  "CURRENCY_CONVERSION",
  "POWER_RULE",
  "RECOMMENDATION",
]);
export type AuditStep = z.infer<typeof AuditStepSchema>;

export const AuditEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  step: AuditStepSchema,
  quoteId: z.string(),
  ruleApplied: z.string(),
  result: z.string(),
  reason: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const DraftSchema = z.object({
  id: z.string(),
  quoteId: z.string(),
  supplierName: z.string(),
  to: z.string(),
  subject: z.string(),
  body: z.string(),
  status: z.literal("DRAFT_ONLY"),
  reason: z.string(),
  createdAt: z.string(),
  requiresHumanReview: z.literal(true),
});
export type Draft = z.infer<typeof DraftSchema>;

export const TokenUsageSchema = z.object({
  input: z.number().int().nonnegative(),
  output: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const AiProviderNameSchema = z.enum([
  "openai",
  "gemini",
  "openrouter",
]);
export type AiProviderName = z.infer<typeof AiProviderNameSchema>;

export const ExecutionMetaSchema = z.object({
  modeRequested: AnalyzeModeSchema,
  modeExecuted: AnalyzeModeSchema,
  aiUsed: z.boolean(),
  provider: AiProviderNameSchema.nullable(),
  model: z.string().nullable(),
  thinkingLevel: z.string().nullable(),
  fallbackReason: z.string().nullable(),
  tokens: TokenUsageSchema,
  estimatedCostUsd: z.number().nonnegative(),
  durationMs: z.number().nonnegative(),
  aiFieldsUsed: z.number().int().nonnegative(),
  notes: z.array(z.string()),
});
export type ExecutionMeta = z.infer<typeof ExecutionMetaSchema>;

export const AnalyzeRequestSchema = z.object({
  minKwCop: z.number().finite().positive().max(1_000_000),
  eurToUsdRate: z.number().finite().positive().max(100_000),
  rawQuotesText: z.string().trim().min(1).max(20_000),
  mode: AnalyzeModeSchema.default("deterministic"),
  connection: z.enum(["openai", "gemini", "openrouter"]).optional(),
  modelId: z.string().trim().max(100).optional(),
  thinkingLevel: z.string().trim().max(20).optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalysisResultSchema = z.object({
  generatedAt: z.string(),
  request: z.object({
    minKwCop: z.number(),
    eurToUsdRate: z.number(),
    mode: AnalyzeModeSchema,
  }),
  quotes: z.array(EvaluatedQuoteSchema),
  duplicates: z.array(DuplicateSchema),
  missingFields: z.array(MissingFieldSchema),
  comparison: ComparisonSchema,
  auditLog: z.array(AuditEntrySchema),
  drafts: z.array(DraftSchema),
  reportMarkdown: z.string(),
  executionMeta: ExecutionMetaSchema,
  warnings: z.array(z.string()),
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

export const AnalyzeErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    issues: z
      .array(
        z.object({
          path: z.string(),
          message: z.string(),
        }),
      )
      .optional(),
  }),
});
export type AnalyzeError = z.infer<typeof AnalyzeErrorSchema>;
