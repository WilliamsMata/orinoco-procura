import type {
  AnalyzeMode,
  ExecutionMeta,
  TokenUsage,
} from "./schemas";

export function createExecutionMeta(
  modeRequested: AnalyzeMode,
  fallbackReason: string | null = null,
): ExecutionMeta {
  return {
    modeRequested,
    modeExecuted: "deterministic",
    aiUsed: false,
    provider: null,
    model: null,
    thinkingLevel: null,
    fallbackReason,
    tokens: { input: 0, output: 0, total: 0 },
    estimatedCostUsd: 0,
    durationMs: 0,
    aiFieldsUsed: 0,
    notes: [],
  };
}

export function sumTokenUsage(
  left: TokenUsage,
  right: TokenUsage,
): TokenUsage {
  const input = left.input + right.input;
  const output = left.output + right.output;
  return {
    input,
    output,
    total: input + output,
  };
}

export function roundCost(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000_000) / 1_000_000;
}
