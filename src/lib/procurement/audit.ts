import { formatMoney, formatNumber, formatPower } from "./format";
import type {
  AuditEntry,
  Comparison,
  Duplicate,
  EvaluatedQuote,
  MissingField,
} from "./schemas";

interface AuditInput {
  quotes: EvaluatedQuote[];
  duplicates: Duplicate[];
  missingFields: MissingField[];
  comparison: Comparison;
  now: Date;
  extractionNotes?: Record<string, string>;
}

export function buildAuditLog({
  quotes,
  duplicates,
  missingFields,
  comparison,
  now,
  extractionNotes = {},
}: AuditInput): AuditEntry[] {
  const entries: AuditEntry[] = [];
  const timestamp = now.toISOString();

  const add = (entry: Omit<AuditEntry, "id" | "timestamp">) => {
    entries.push({
      id: `AUD-${String(entries.length + 1).padStart(4, "0")}`,
      timestamp,
      ...entry,
    });
  };

  for (const quote of quotes) {
    const data = [
      `potencia ${formatPower(
        quote.powerValue.value,
        quote.powerUnit.value,
        quote.powerRegime.value,
      )}`,
      `precio ${formatMoney(quote.priceOriginal.value, quote.currency.value)}`,
      quote.deliveryDays.value !== null
        ? `entrega ${formatNumber(quote.deliveryDays.value)} días`
        : "entrega no indicada",
      quote.warrantyMonths.value !== null
        ? `garantía ${formatNumber(quote.warrantyMonths.value)} meses`
        : quote.warrantyMonths.rawSnippet
          ? "garantía no indicada"
          : "garantía no mencionada",
    ].join("; ");

    const copyNote = quote.copyOf
      ? ` Referencia de copia de ${quote.copyOf}; los campos heredados conservan la evidencia de la fuente original.`
      : "";
    const aiNote = extractionNotes[quote.id]
      ? ` ${extractionNotes[quote.id]}`
      : "";

    add({
      step: "EXTRACTION",
      quoteId: quote.id,
      ruleApplied: "DETERMINISTIC_PATTERN_EXTRACTION",
      result: `${quote.supplierName}: ${data}.`,
      reason: `Extracción con trazabilidad por campo en sourceEvidence; sin conversiones de ingeniería ni equivalencias.${copyNote}${aiNote}`.trim(),
    });
  }

  for (const duplicate of duplicates) {
    add({
      step: "DEDUPLICATION",
      quoteId: duplicate.quoteId,
      ruleApplied: duplicate.rule,
      result: `DUPLICATE de ${duplicate.duplicateOf} (huella ${duplicate.fingerprint}).`,
      reason: duplicate.reason,
    });
  }

  for (const missing of missingFields) {
    const evidence = missing.rawSnippet
      ? ` Evidencia: "${missing.rawSnippet}".`
      : "";
    add({
      step: "VALIDATION",
      quoteId: missing.quoteId,
      ruleApplied: "REQUIRED_FIELD_CHECK",
      result: `FALTANTE: ${missing.label} (${missing.severity}).`,
      reason: `${missing.reason}${evidence}`,
    });
  }

  for (const quote of quotes.filter(
    (item) =>
      !item.duplicateOf &&
      item.priceOriginal.value !== null &&
      item.currency.value !== "UNKNOWN",
  )) {
    const isEur = quote.currency.value === "EUR";
    const rate = isEur ? comparison.request.eurToUsdRate : 1;
    const result = isEur
      ? `EUR ${formatNumber(quote.priceOriginal.value)} × ${formatNumber(rate, 4)} = USD ${formatNumber(quote.priceUsd)}.`
      : `USD ${formatNumber(quote.priceOriginal.value)} sin conversión.`;

    const reason = isEur
      ? "Conversión aritmética local usando el tipo de cambio configurado; la IA no participa en el cálculo."
      : quote.isComparable
        ? "La moneda original ya está en USD; no se requiere conversión."
        : "Monto USD informativo; la cotización no participa del ranking por la regla estricta de potencia.";

    add({
      step: "CURRENCY_CONVERSION",
      quoteId: quote.id,
      ruleApplied: isEur ? "EUR_TO_USD_CONFIGURED_RATE" : "USD_IDENTITY",
      result,
      reason,
    });
  }

  for (const quote of quotes.filter((item) => !item.duplicateOf)) {
    if (quote.status === "BELOW_MIN_POWER") {
      add({
        step: "POWER_RULE",
        quoteId: quote.id,
        ruleApplied: "MINIMUM_CONTINUOUS_POWER_CHECK",
        result: `Bajo mínimo: ${formatPower(
          quote.powerValue.value,
          quote.powerUnit.value,
          quote.powerRegime.value,
        )} < ${formatNumber(comparison.request.minKwCop)} kW COP.`,
        reason:
          "La cotización declara kW COP, pero no alcanza la potencia mínima solicitada; queda fuera del ranking.",
      });
      continue;
    }

    if (quote.status === "NOT_COMPARABLE_POWER_UNIT") {
      add({
        step: "POWER_RULE",
        quoteId: quote.id,
        ruleApplied: "NO_KVA_TO_KW_ASSUMPTION",
        result: `NO COMPARABLE: ${formatPower(
          quote.powerValue.value,
          quote.powerUnit.value,
          quote.powerRegime.value,
        )} no se convierte a kW COP.`,
        reason:
          "Regla inquebrantable: no se asume equivalencia entre kVA y kW. Requiere ficha técnica y confirmación del proveedor.",
      });
      continue;
    }

    if (quote.status === "NOT_COMPARABLE_POWER_REGIME") {
      add({
        step: "POWER_RULE",
        quoteId: quote.id,
        ruleApplied: "NO_PRP_ESP_TO_COP_ASSUMPTION",
        result: `NO COMPARABLE: ${formatPower(
          quote.powerValue.value,
          quote.powerUnit.value,
          quote.powerRegime.value,
        )} no se convierte a COP.`,
        reason:
          "Regla inquebrantable: PRP/ESP no se asumen equivalentes a potencia continua COP.",
      });
      continue;
    }

    if (quote.status === "NOT_COMPARABLE_MISSING_POWER") {
      add({
        step: "POWER_RULE",
        quoteId: quote.id,
        ruleApplied: "POWER_DATA_REQUIRED",
        result: "NO COMPARABLE: potencia/unidad faltante.",
        reason:
          "Sin potencia y unidad verificables no es posible comparar contra kW COP.",
      });
      continue;
    }

    if (quote.isComparable) {
      add({
        step: "POWER_RULE",
        quoteId: quote.id,
        ruleApplied: "STRICT_KW_COP_MATCH",
        result: `CUMPLE: ${formatPower(
          quote.powerValue.value,
          quote.powerUnit.value,
          quote.powerRegime.value,
        )} ≥ ${formatNumber(comparison.request.minKwCop)} kW COP.`,
        reason:
          "La comparación se realizó únicamente porque la unidad y el régimen coinciden con la solicitud; no se aplicaron equivalencias.",
      });
    }
  }

  add({
    step: "RECOMMENDATION",
    quoteId: "GLOBAL",
    ruleApplied: "HUMAN_REVIEW_RECOMMENDATION",
    result: comparison.winnerId
      ? `GANADOR RECOMENDADO: ${comparison.winnerId} (ranking: ${comparison.ranking.join(" > ") || "sin comparables"}).`
      : "SIN GANADOR: no hay cotizaciones comparables y completas.",
    reason: comparison.recommendation.detail,
  });

  return entries;
}
