import { formatNumber } from "./format";
import type {
  AuditStep,
  EvaluatedQuote,
  MissingField,
  MissingFieldName,
  PowerRegime,
  PowerUnit,
  QuoteStatus,
} from "./schemas";

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  COMPARABLE_BEST: "Comparable - Mejor Opción",
  COMPARABLE_INCOMPLETE: "Comparable - Incompleta",
  COMPARABLE_ALTERNATIVE: "Comparable - Alternativa",
  NOT_COMPARABLE_POWER_UNIT: "No Comparable (unidad de potencia)",
  NOT_COMPARABLE_POWER_REGIME: "No Comparable (régimen de potencia)",
  NOT_COMPARABLE_MISSING_POWER: "No Comparable (potencia faltante)",
  NOT_COMPARABLE_MISSING_PRICE: "No Comparable (precio/divisa faltante)",
  BELOW_MIN_POWER: "Bajo Potencia Mínima",
  DUPLICATE: "Duplicado Excluido",
};

export function quoteStatusLabel(
  status: QuoteStatus,
  powerUnit?: PowerUnit,
  powerRegime?: PowerRegime,
): string {
  if (
    status === "NOT_COMPARABLE_POWER_UNIT" &&
    powerUnit &&
    powerUnit !== "UNKNOWN"
  ) {
    const regime =
      powerRegime && powerRegime !== "UNKNOWN" ? ` ${powerRegime}` : "";
    return `No Comparable (${powerUnit}${regime})`;
  }

  if (
    status === "NOT_COMPARABLE_POWER_REGIME" &&
    powerRegime &&
    powerRegime !== "UNKNOWN"
  ) {
    return `No Comparable (régimen ${powerRegime})`;
  }

  return QUOTE_STATUS_LABELS[status];
}

export function compactQuoteStatusLabel(status: QuoteStatus): string {
  switch (status) {
    case "COMPARABLE_BEST":
      return "Mejor opción";
    case "COMPARABLE_INCOMPLETE":
      return "Incompleta";
    case "COMPARABLE_ALTERNATIVE":
      return "Alternativa";
    case "BELOW_MIN_POWER":
      return "Bajo mínimo";
    case "DUPLICATE":
      return "Duplicada";
    case "NOT_COMPARABLE_POWER_UNIT":
    case "NOT_COMPARABLE_POWER_REGIME":
    case "NOT_COMPARABLE_MISSING_POWER":
    case "NOT_COMPARABLE_MISSING_PRICE":
      return "No comparable";
    default:
      return QUOTE_STATUS_LABELS[status];
  }
}

export const MISSING_FIELD_SHORT_LABELS: Record<MissingFieldName, string> = {
  powerKwCop: "Potencia kW COP",
  warrantyMonths: "Garantía",
  deliveryDays: "Entrega",
  priceOriginal: "Precio",
  currency: "Moneda",
};

export type WarrantyState = "indicated" | "explicit_no" | "not_indicated";

/**
 * "Sin garantía" is only used when the supplier explicitly excludes it.
 * Missing or "no indicada" stays as missing information (never as a negative).
 */
export function warrantyState(
  quote: Pick<EvaluatedQuote, "warrantyMonths">,
): WarrantyState {
  if (quote.warrantyMonths.value !== null) {
    return "indicated";
  }
  if (/sin\s+garant[ií]a/i.test(quote.warrantyMonths.rawSnippet)) {
    return "explicit_no";
  }
  return "not_indicated";
}

export function warrantyShortLabel(
  quote: Pick<EvaluatedQuote, "warrantyMonths">,
): string {
  const state = warrantyState(quote);
  if (state === "indicated") {
    return `${formatNumber(quote.warrantyMonths.value)} meses`;
  }
  return state === "explicit_no" ? "Sin garantía" : "No indicada";
}

export function warrantyCaveat(
  quote: Pick<EvaluatedQuote, "warrantyMonths">,
): string | null {
  const state = warrantyState(quote);
  if (state === "explicit_no") {
    return "sin garantía";
  }
  if (state === "not_indicated") {
    return "garantía no indicada";
  }
  return null;
}

export function missingFieldPhrase(field: MissingField): string {
  switch (field.field) {
    case "powerKwCop":
      return "potencia kW COP no verificada";
    case "warrantyMonths":
      return "garantía no indicada";
    case "deliveryDays":
      return "entrega no indicada";
    case "priceOriginal":
      return "precio no indicado";
    case "currency":
      return "moneda no indicada";
    default:
      return field.label.toLowerCase();
  }
}

export const AUDIT_STEP_LABELS: Record<AuditStep, string> = {
  EXTRACTION: "Extracción",
  DEDUPLICATION: "Duplicado",
  VALIDATION: "Validación",
  CURRENCY_CONVERSION: "Conversión",
  POWER_RULE: "Potencia",
  RECOMMENDATION: "Recomendación",
};

export const EVIDENCE_FIELD_LABELS: Record<string, string> = {
  supplierName: "Proveedor",
  powerValue: "Potencia",
  powerUnit: "Unidad",
  powerRegime: "Régimen",
  priceOriginal: "Precio original",
  currency: "Moneda",
  deliveryDays: "Entrega",
  warrantyMonths: "Garantía",
  copyOf: "Referencia de copia",
};
