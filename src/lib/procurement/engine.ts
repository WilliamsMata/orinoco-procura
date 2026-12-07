import { buildAuditLog } from "./audit";
import { compareQuotes } from "./comparator";
import { buildDrafts } from "./drafts";
import { createExecutionMeta } from "./meta";
import { parseQuotes, resolveCopyReferences } from "./parser";
import { renderReportMarkdown } from "./report";
import type {
  AnalysisResult,
  AnalyzeRequest,
  ExecutionMeta,
  ParsedQuote,
} from "./schemas";
import { detectDuplicates, detectMissingFields } from "./validator";

export interface EngineOptions {
  now?: Date;
  executionMeta?: ExecutionMeta;
  extractionNotes?: Record<string, string>;
  warnings?: string[];
}

export function evaluateProcurementAnalysis(
  input: AnalyzeRequest,
  parsedQuotes: ParsedQuote[],
  options: EngineOptions = {},
): AnalysisResult {
  const now = options.now ?? new Date();
  const warnings = [...(options.warnings ?? [])];
  const quotes = resolveCopyReferences(parsedQuotes, warnings);
  const duplicates = detectDuplicates(quotes);
  const missingFields = detectMissingFields(quotes);
  const { quotes: evaluatedQuotes, comparison } = compareQuotes(
    quotes,
    duplicates,
    missingFields,
    {
      minKwCop: input.minKwCop,
      eurToUsdRate: input.eurToUsdRate,
    },
  );

  const executionMeta =
    options.executionMeta ??
    createExecutionMeta(
      input.mode,
      input.mode === "ai_assisted"
        ? "La IA no fue utilizada; se ejecutó el análisis sin IA."
        : null,
    );

  const auditLog = buildAuditLog({
    quotes: evaluatedQuotes,
    duplicates,
    missingFields,
    comparison,
    now,
    extractionNotes: options.extractionNotes,
  });
  const drafts = buildDrafts(
    evaluatedQuotes,
    missingFields,
    input.minKwCop,
    now,
  );

  const base: Omit<AnalysisResult, "reportMarkdown"> = {
    generatedAt: now.toISOString(),
    request: {
      minKwCop: input.minKwCop,
      eurToUsdRate: input.eurToUsdRate,
      mode: input.mode,
    },
    quotes: evaluatedQuotes,
    duplicates,
    missingFields,
    comparison,
    auditLog,
    drafts,
    executionMeta,
    warnings,
  };

  return {
    ...base,
    reportMarkdown: renderReportMarkdown(base),
  };
}

export function runProcurementAnalysis(
  input: AnalyzeRequest,
  options: EngineOptions = {},
): AnalysisResult {
  const parsed = parseQuotes(input.rawQuotesText);
  return evaluateProcurementAnalysis(input, parsed.quotes, {
    ...options,
    warnings: [...parsed.warnings, ...(options.warnings ?? [])],
  });
}
