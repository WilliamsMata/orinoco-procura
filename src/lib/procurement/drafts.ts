import { formatMoney, formatNumber, formatPower } from "./format";
import type {
  Draft,
  EvaluatedQuote,
  MissingField,
} from "./schemas";

function supplierEmail(quote: EvaluatedQuote): string {
  const slug = quote.id.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `compras@proveedor-${slug}.example`;
}

function missingFor(
  quoteId: string,
  missingFields: MissingField[],
): MissingField[] {
  return missingFields.filter((field) => field.quoteId === quoteId);
}

function quoteNeedsClarification(
  quote: EvaluatedQuote,
  missingFields: MissingField[],
): boolean {
  if (quote.status === "DUPLICATE" || quote.status === "COMPARABLE_BEST") {
    return false;
  }

  return (
    quote.status === "BELOW_MIN_POWER" ||
    quote.status.startsWith("NOT_COMPARABLE") ||
    missingFields.length > 0
  );
}

function priceLabel(quote: EvaluatedQuote): string {
  if (quote.priceOriginal.value === null) {
    return "sin precio indicado";
  }
  if (quote.currency.value === "UNKNOWN") {
    return `precio ${formatNumber(quote.priceOriginal.value)} sin moneda`;
  }
  return formatMoney(quote.priceOriginal.value, quote.currency.value);
}

function missingCommercialCategories(
  missingFields: MissingField[],
): string[] {
  const categories = new Set<string>();

  for (const field of missingFields) {
    if (field.field === "priceOriginal" || field.field === "currency") {
      categories.add("precio");
    } else if (field.field === "warrantyMonths") {
      categories.add("garantía");
    } else if (field.field === "deliveryDays") {
      categories.add("plazo de entrega");
    }
  }

  return [...categories];
}

function subjectForQuote(
  quote: EvaluatedQuote,
  hasPowerIssue: boolean,
  missingFields: MissingField[],
): string {
  const power = formatPower(
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
  );

  if (hasPowerIssue) {
    return `Aclaración técnica y comercial — Cotización ${quote.id} (${power})`;
  }

  const categories = missingCommercialCategories(missingFields);
  const label =
    categories.length === 1 ? categories[0] : "información comercial";
  return `Aclaración de ${label} — Cotización ${quote.id} (${power})`;
}

function headerForQuote(quote: EvaluatedQuote, minKwCop: number): string {
  const price = priceLabel(quote);
  const delivery =
    quote.deliveryDays.value !== null
      ? `${formatNumber(quote.deliveryDays.value)} días`
      : "no indicada";

  return [
    `Estimado equipo de ${quote.supplierName}:`,
    "",
    `Estamos evaluando su cotización ${quote.id} (${price}; entrega ${delivery}) para una solicitud de un generador eléctrico con potencia mínima de ${formatNumber(minKwCop)} kW en régimen COP (potencia continua).`,
  ].join("\n");
}

function footer(): string {
  return [
    "",
    "Quedamos atentos a su confirmación por escrito.",
    "",
    "Saludos cordiales,",
    "Equipo de Procura",
    "Orinoco Procura AI — borrador para revisión manual",
  ].join("\n");
}

function secondTechnicalItem(hasWarrantyMissing: boolean): string {
  return hasWarrantyMissing
    ? "2. El plazo y las condiciones de garantía, que no fueron indicados en su cotización."
    : "2. Cualquier restricción de operación o condición técnica relevante para la selección.";
}

function kvaPowerClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasWarrantyMissing: boolean,
): string {
  const declaredPower = formatPower(
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
  );

  return [
    headerForQuote(quote, minKwCop),
    "",
    "Para poder comparar técnicamente su oferta, le solicitamos confirmar por escrito:",
    `1. La capacidad continua real del generador en kW COP (no ${declaredPower}), indicando el factor de potencia y adjuntando la ficha técnica.`,
    secondTechnicalItem(hasWarrantyMissing),
    "",
    `La solicitud exige ${formatNumber(minKwCop)} kW COP. No asumiremos equivalencias entre kVA y kW ni entre PRP/ESP y COP; la comparación se realizará únicamente con datos confirmados por ustedes.`,
    footer(),
  ].join("\n");
}

function regimePowerClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasWarrantyMissing: boolean,
): string {
  const declaredPower = formatPower(
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
  );
  const declaredRegime =
    quote.powerRegime.value !== "UNKNOWN"
      ? ` (no ${quote.powerRegime.value})`
      : "";

  return [
    headerForQuote(quote, minKwCop),
    "",
    "Para poder comparar técnicamente su oferta, le solicitamos confirmar por escrito:",
    `1. La potencia continua real del generador en régimen COP${declaredRegime} para la oferta de ${declaredPower}.`,
    secondTechnicalItem(hasWarrantyMissing),
    "",
    `La solicitud exige ${formatNumber(minKwCop)} kW COP. No asumiremos equivalencias entre PRP/ESP y COP; la comparación se realizará únicamente con datos confirmados por ustedes.`,
    footer(),
  ].join("\n");
}

function minimumPowerClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasWarrantyMissing: boolean,
): string {
  const offeredPower = formatPower(
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
  );
  const parts = [
    headerForQuote(quote, minKwCop),
    "",
    `Para poder comparar técnicamente su oferta, le informamos que la oferta de ${offeredPower} no alcanza el mínimo solicitado de ${formatNumber(minKwCop)} kW COP.`,
    "",
    "¿Disponen de un equipo alternativo que cumpla con esa potencia mínima? Si es así, le agradecemos enviar una cotización actualizada con potencia, precio, plazo de entrega y garantía.",
  ];

  if (hasWarrantyMissing) {
    parts.push(
      "",
      "Adicionalmente, le solicitamos confirmar el plazo y las condiciones de garantía, que no fueron indicados en su cotización.",
    );
  }

  parts.push(
    "",
    "La comparación se realizará únicamente con la información confirmada por escrito.",
    footer(),
  );

  return parts.join("\n");
}

function genericPowerClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasWarrantyMissing: boolean,
): string {
  return [
    headerForQuote(quote, minKwCop),
    "",
    "Para poder comparar técnicamente su oferta, le solicitamos confirmar por escrito:",
    "1. La capacidad continua real del generador en kW COP, indicando la unidad y el régimen declarados en la cotización.",
    secondTechnicalItem(hasWarrantyMissing),
    "",
    `La solicitud exige ${formatNumber(minKwCop)} kW COP. No asumiremos equivalencias entre kVA y kW ni entre PRP/ESP y COP; la comparación se realizará únicamente con datos confirmados por ustedes.`,
    footer(),
  ].join("\n");
}

function powerClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasWarrantyMissing: boolean,
): string {
  if (quote.status === "BELOW_MIN_POWER") {
    return minimumPowerClarificationBody(
      quote,
      minKwCop,
      hasWarrantyMissing,
    );
  }

  if (quote.status === "NOT_COMPARABLE_POWER_REGIME") {
    return regimePowerClarificationBody(
      quote,
      minKwCop,
      hasWarrantyMissing,
    );
  }

  if (
    quote.status === "NOT_COMPARABLE_POWER_UNIT" &&
    quote.powerUnit.value === "kVA"
  ) {
    return kvaPowerClarificationBody(
      quote,
      minKwCop,
      hasWarrantyMissing,
    );
  }

  return genericPowerClarificationBody(
    quote,
    minKwCop,
    hasWarrantyMissing,
  );
}

function warrantyClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  hasDeliveryMissing: boolean,
): string {
  const parts = [
    headerForQuote(quote, minKwCop),
    "",
    "Para completar la evaluación, le solicitamos:",
    "1. Especificar los términos y la duración de la garantía (actualmente no indicada en la cotización).",
  ];

  if (hasDeliveryMissing) {
    parts.push(
      "2. Confirmar el plazo de entrega, que no fue indicado en la cotización.",
    );
  } else {
    parts.push(
      `2. Confirmar la vigencia de la oferta y, si es posible, mejorar el plazo de entrega de ${formatNumber(quote.deliveryDays.value)} días.`,
    );
  }

  parts.push(
    "",
    "Estos datos son necesarios para comparar su oferta en igualdad de condiciones con las demás cotizaciones recibidas.",
    footer(),
  );

  return parts.join("\n");
}

function genericClarificationBody(
  quote: EvaluatedQuote,
  minKwCop: number,
  missingFields: MissingField[],
): string {
  return [
    headerForQuote(quote, minKwCop),
    "",
    "Para completar la evaluación de su oferta, le solicitamos confirmar:",
    ...missingFields.map(
      (field, index) => `${index + 1}. ${field.label}: ${field.reason}`,
    ),
    footer(),
  ].join("\n");
}

export function buildDrafts(
  quotes: EvaluatedQuote[],
  missingFields: MissingField[],
  minKwCop: number,
  now: Date,
): Draft[] {
  const drafts: Draft[] = [];
  const createdAt = now.toISOString();

  for (const quote of quotes) {
    const quoteMissingFields = missingFor(quote.id, missingFields);
    if (!quoteNeedsClarification(quote, quoteMissingFields)) {
      continue;
    }

    const hasPowerIssue =
      quote.status === "NOT_COMPARABLE_POWER_UNIT" ||
      quote.status === "NOT_COMPARABLE_POWER_REGIME" ||
      quote.status === "NOT_COMPARABLE_MISSING_POWER" ||
      quote.status === "BELOW_MIN_POWER" ||
      quoteMissingFields.some((field) => field.field === "powerKwCop");
    const hasWarrantyMissing = quoteMissingFields.some(
      (field) => field.field === "warrantyMonths",
    );
    const hasDeliveryMissing = quoteMissingFields.some(
      (field) => field.field === "deliveryDays",
    );
    const hasPriceMissing = quoteMissingFields.some(
      (field) =>
        field.field === "priceOriginal" || field.field === "currency",
    );

    const subject = subjectForQuote(
      quote,
      hasPowerIssue,
      quoteMissingFields,
    );

    const body = hasPowerIssue
      ? powerClarificationBody(quote, minKwCop, hasWarrantyMissing)
      : hasPriceMissing
        ? genericClarificationBody(quote, minKwCop, quoteMissingFields)
        : hasWarrantyMissing
          ? warrantyClarificationBody(quote, minKwCop, hasDeliveryMissing)
          : genericClarificationBody(quote, minKwCop, quoteMissingFields);

    const missingText = quoteMissingFields
      .map((field) => field.label)
      .join(", ");

    drafts.push({
      id: `DRAFT-${quote.id}`,
      quoteId: quote.id,
      supplierName: quote.supplierName,
      to: supplierEmail(quote),
      subject,
      body,
      status: "DRAFT_ONLY",
      reason: `${quote.statusReason}${missingText ? ` Faltantes: ${missingText}.` : ""}`,
      createdAt,
      requiresHumanReview: true,
    });
  }

  return drafts;
}
