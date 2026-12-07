import type { AnalyzeRequest } from "./schemas";

export const DEFAULT_MIN_KW_COP = 1200;
export const DEFAULT_EUR_TO_USD_RATE = 1.1;

export const BASE_CASE_TEXT = [
  "Cotización A: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses",
  "Cotización B: 1.500 kVA PRP, USD 160.000, entrega 14 días",
  "Cotización C: 1.250 kW COP, EUR 170.000, entrega 35 días, garantía no indicada",
  "Cotización A2: copia exacta de A",
].join("\n");

export const ALTERNATIVE_CASE_TEXT = [
  "Cotización A: 1,300 kW COP, EUR 150,000, entrega 30 días, garantía 18 meses",
  "Cotización B: 1.100 kW COP, USD 140.000, entrega 20 días, garantía 12 meses",
  "Cotización C: 2.000 kVA PRP, USD 120.000, entrega 10 días, garantía 24 meses",
].join("\n");

export function getBaseCaseInput(): AnalyzeRequest {
  return {
    minKwCop: DEFAULT_MIN_KW_COP,
    eurToUsdRate: DEFAULT_EUR_TO_USD_RATE,
    rawQuotesText: BASE_CASE_TEXT,
    mode: "deterministic",
  };
}
