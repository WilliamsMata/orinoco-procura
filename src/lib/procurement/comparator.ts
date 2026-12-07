import { formatMoney, formatNumber, formatPower } from "./format";
import type {
  Comparison,
  Currency,
  Duplicate,
  EvaluatedQuote,
  MissingField,
  ParsedQuote,
  QuoteStatus,
} from "./schemas";
import { computeFingerprint } from "./validator";

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizePriceToUsd(
  value: number | null,
  currency: Currency,
  eurToUsdRate: number,
): number | null {
  if (value === null) {
    return null;
  }
  if (currency === "USD") {
    return roundCurrency(value);
  }
  if (currency === "EUR") {
    return roundCurrency(value * eurToUsdRate);
  }
  return null;
}

function missingLabelsFor(
  quoteId: string,
  missingFields: MissingField[],
): string {
  return missingFields
    .filter((field) => field.quoteId === quoteId)
    .map((field) => field.label)
    .join(", ");
}

function deliveryLabel(days: number | null): string {
  return days === null ? "entrega no indicada" : `${formatNumber(days)} días`;
}

function warrantyLabel(months: number | null): string {
  return months === null ? "garantía no indicada" : `${formatNumber(months)} meses de garantía`;
}

function rankCandidates(candidates: EvaluatedQuote[]): EvaluatedQuote[] {
  return [...candidates].sort((left, right) => {
    // Las completas siempre van primero: así la "Mejor opción" es también la #1.
    if (left.isComplete !== right.isComplete) {
      return left.isComplete ? -1 : 1;
    }

    const priceDifference = (left.priceUsd ?? Number.POSITIVE_INFINITY) -
      (right.priceUsd ?? Number.POSITIVE_INFINITY);
    if (priceDifference !== 0) {
      return priceDifference;
    }

    const deliveryDifference =
      (left.deliveryDays.value ?? Number.POSITIVE_INFINITY) -
      (right.deliveryDays.value ?? Number.POSITIVE_INFINITY);
    if (deliveryDifference !== 0) {
      return deliveryDifference;
    }

    const warrantyDifference =
      (right.warrantyMonths.value ?? Number.NEGATIVE_INFINITY) -
      (left.warrantyMonths.value ?? Number.NEGATIVE_INFINITY);
    if (warrantyDifference !== 0) {
      return warrantyDifference;
    }

    return left.id.localeCompare(right.id);
  });
}

function buildRecommendation(
  quotes: EvaluatedQuote[],
  missingFields: MissingField[],
  request: { minKwCop: number; eurToUsdRate: number },
): Comparison["recommendation"] {
  const winner = quotes.find((quote) => quote.status === "COMPARABLE_BEST");
  const duplicates = quotes.filter((quote) => quote.status === "DUPLICATE");
  const blocked = quotes.filter(
    (quote) =>
      quote.status !== "DUPLICATE" &&
      quote.status !== "COMPARABLE_BEST" &&
      quote.status !== "COMPARABLE_ALTERNATIVE" &&
      quote.status !== "COMPARABLE_INCOMPLETE",
  );
  const incomplete = quotes.filter(
    (quote) => quote.status === "COMPARABLE_INCOMPLETE",
  );

  const caveats: string[] = [];

  for (const duplicate of duplicates) {
    caveats.push(
      `${duplicate.id}: excluida por duplicado de ${duplicate.duplicateOf}.`,
    );
  }

  for (const quote of blocked) {
    const missing = missingLabelsFor(quote.id, missingFields);
    caveats.push(
      `${quote.id}: ${quote.statusReason}${missing ? ` Faltantes: ${missing}.` : ""}`,
    );
  }

  for (const quote of incomplete) {
    const missing = missingLabelsFor(quote.id, missingFields);
    caveats.push(
      `${quote.id}: comparable pero incompleta (${missing || "datos faltantes"}). Precio ${formatMoney(quote.priceUsd, "USD")}; ${deliveryLabel(quote.deliveryDays.value)}; ${warrantyLabel(quote.warrantyMonths.value)}.`,
    );
  }

  const clarificationIds = [...blocked, ...incomplete]
    .map((quote) => quote.id)
    .sort();

  const clarification =
    clarificationIds.length > 0
      ? `Se recomienda solicitar aclaración a ${clarificationIds.join(" y ")} antes de adjudicar.`
      : "No se requieren aclaraciones adicionales según los datos disponibles.";

  if (!winner) {
    return {
      headline:
        "No hay una cotización comparable y completa para recomendar en este momento.",
      detail: `Solicitud mínima: ${formatNumber(request.minKwCop)} kW COP. Tipo de cambio aplicado: 1 EUR = ${formatNumber(request.eurToUsdRate, 4)} USD. No se asumieron equivalencias entre kVA y kW ni entre PRP/ESP y COP. ${caveats.join(" ")} ${clarification}`.trim(),
      caveats,
    };
  }

  const winnerDescription = `Precio normalizado ${formatMoney(winner.priceUsd, "USD")}; ${deliveryLabel(winner.deliveryDays.value)}; ${warrantyLabel(winner.warrantyMonths.value)}.`;

  return {
    headline: `${winner.supplierName} (cotización ${winner.id}) es la mejor opción comparable y completa hasta el momento.`,
    detail: `${winnerDescription} ${caveats.join(" ")} ${clarification} No se asumieron equivalencias entre kVA y kW ni entre PRP/ESP y COP.`.trim(),
    caveats,
  };
}

export interface ComparisonOutput {
  quotes: EvaluatedQuote[];
  comparison: Comparison;
}

export function compareQuotes(
  quotes: ParsedQuote[],
  duplicates: Duplicate[],
  missingFields: MissingField[],
  request: { minKwCop: number; eurToUsdRate: number },
): ComparisonOutput {
  const duplicateByQuote = new Map(
    duplicates.map((duplicate) => [duplicate.quoteId, duplicate]),
  );

  const preliminary: EvaluatedQuote[] = quotes.map((quote) => {
    const duplicate = duplicateByQuote.get(quote.id);
    const quoteMissingFields = missingFields.filter(
      (field) => field.quoteId === quote.id,
    );
    const fingerprint = computeFingerprint(quote);
    const priceUsd = normalizePriceToUsd(
      quote.priceOriginal.value,
      quote.currency.value,
      request.eurToUsdRate,
    );

    let status: QuoteStatus = "COMPARABLE_ALTERNATIVE";
    let statusReason = "";
    let isComparable = false;

    if (duplicate) {
      status = "DUPLICATE";
      statusReason = `Duplicado de ${duplicate.duplicateOf}; fuera de la comparación activa.`;
    } else if (
      quote.priceOriginal.value === null ||
      quote.currency.value === "UNKNOWN" ||
      priceUsd === null
    ) {
      status = "NOT_COMPARABLE_MISSING_PRICE";
      statusReason =
        "No hay precio y moneda USD/EUR suficientes para normalizar el monto.";
    } else if (
      quote.powerValue.value === null &&
      quote.powerUnit.value === "UNKNOWN"
    ) {
      status = "NOT_COMPARABLE_MISSING_POWER";
      statusReason =
        "No se identificó potencia ni unidad; no puede compararse contra kW COP.";
    } else if (quote.powerUnit.value !== "kW") {
      status = "NOT_COMPARABLE_POWER_UNIT";
      statusReason = `${formatPower(quote.powerValue.value, quote.powerUnit.value, quote.powerRegime.value)} no es equivalente a la solicitud de ${formatNumber(request.minKwCop)} kW COP. Requiere aclaración técnica: unidad/régimen no equivalente.`;
    } else if (quote.powerRegime.value !== "COP") {
      status = "NOT_COMPARABLE_POWER_REGIME";
      statusReason = `${formatPower(quote.powerValue.value, quote.powerUnit.value, quote.powerRegime.value)} no es equivalente a potencia continua COP; no se asume equivalencia PRP/ESP ↔ COP.`;
    } else if (
      quote.powerValue.value !== null &&
      quote.powerValue.value < request.minKwCop
    ) {
      status = "BELOW_MIN_POWER";
      statusReason = `${formatPower(quote.powerValue.value, quote.powerUnit.value, quote.powerRegime.value)} está por debajo del mínimo solicitado de ${formatNumber(request.minKwCop)} kW COP.`;
    } else {
      status = "COMPARABLE_ALTERNATIVE";
      statusReason =
        "Potencia en kW COP verificada; pendiente de posición en el ranking.";
      isComparable = true;
    }

    return {
      ...quote,
      status,
      statusReason,
      fingerprint: fingerprint.hash,
      duplicateOf: duplicate?.duplicateOf ?? null,
      priceUsd,
      isComparable,
      isComplete: quoteMissingFields.length === 0,
      awardable: false,
      rank: null,
    };
  });

  const candidates = rankCandidates(
    preliminary.filter((quote) => quote.isComparable),
  );
  const winner = candidates.find((quote) => quote.isComplete) ?? null;
  const rankById = new Map(
    candidates.map((quote, index) => [quote.id, index + 1]),
  );

  const evaluated = preliminary.map((quote) => {
    if (!quote.isComparable) {
      return quote;
    }

    const rank = rankById.get(quote.id) ?? null;

    if (winner?.id === quote.id) {
      return {
        ...quote,
        status: "COMPARABLE_BEST" as const,
        statusReason:
          "Mejor opción comparable y completa del ranking local.",
        awardable: true,
        rank,
      };
    }

    if (!quote.isComplete) {
      const missing = missingLabelsFor(quote.id, missingFields);
      return {
        ...quote,
        status: "COMPARABLE_INCOMPLETE" as const,
        statusReason: `Técnicamente comparable, pero incompleta por: ${missing || "datos faltantes"}.`,
        awardable: false,
        rank,
      };
    }

    return {
      ...quote,
      status: "COMPARABLE_ALTERNATIVE" as const,
      statusReason:
        "Comparable y completa, pero no lidera el ranking por precio, entrega o garantía.",
      awardable: true,
      rank,
    };
  });

  const ranking = candidates.map((quote) => quote.id);
  const comparableQuoteIds = [...ranking];
  const duplicateCount = evaluated.filter(
    (quote) => quote.status === "DUPLICATE",
  ).length;
  const comparableCount = evaluated.filter(
    (quote) => quote.isComparable,
  ).length;
  const nonComparableCount =
    evaluated.length - comparableCount - duplicateCount;
  const excluded = evaluated
    .filter(
      (quote) => !quote.isComparable && quote.status !== "DUPLICATE",
    )
    .map((quote) => ({
      quoteId: quote.id,
      status: quote.status,
      reason: quote.statusReason,
    }));

  const normalizedPrices = evaluated
    .filter(
      (quote) =>
        quote.priceOriginal.value !== null &&
        quote.currency.value !== "UNKNOWN",
    )
    .map((quote) => ({
      quoteId: quote.id,
      currency: quote.currency.value,
      originalAmount: quote.priceOriginal.value,
      rateToUsd:
        quote.currency.value === "EUR"
          ? request.eurToUsdRate
          : quote.currency.value === "USD"
            ? 1
            : null,
      priceUsd: quote.priceUsd,
    }));

  const recommendation = buildRecommendation(evaluated, missingFields, request);

  return {
    quotes: evaluated,
    comparison: {
      request: {
        minKwCop: request.minKwCop,
        eurToUsdRate: request.eurToUsdRate,
      },
      counts: {
        totalQuotes: evaluated.length,
        comparableCount,
        nonComparableCount,
        duplicateCount,
      },
      normalizedPrices,
      comparableQuoteIds,
      ranking,
      excluded,
      winnerId: winner?.id ?? null,
      recommendation,
    },
  };
}
