import type {
  Duplicate,
  MissingField,
  ParsedQuote,
} from "./schemas";

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Canonical fingerprint over the technical/commercial attributes that define
 * whether two offers are the same. Supplier labels and raw text are excluded.
 */
export function computeFingerprint(quote: ParsedQuote): {
  canonical: string;
  hash: string;
} {
  const canonical = JSON.stringify([
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
    quote.priceOriginal.value,
    quote.currency.value,
    quote.deliveryDays.value,
    quote.warrantyMonths.value,
  ]);

  return { canonical, hash: fnv1a(canonical) };
}

export function detectDuplicates(quotes: ParsedQuote[]): Duplicate[] {
  const duplicates: Duplicate[] = [];
  const canonicalByQuote = new Map<string, string>();
  const seenByCanonical = new Map<string, string>();
  const quoteIds = new Set(quotes.map((quote) => quote.id));

  for (const quote of quotes) {
    const fingerprint = computeFingerprint(quote);

    if (quote.copyOf && quoteIds.has(quote.copyOf.toUpperCase())) {
      const immediateTarget = quote.copyOf.toUpperCase();
      const canonical =
        canonicalByQuote.get(immediateTarget) ?? immediateTarget;
      canonicalByQuote.set(quote.id, canonical);
      duplicates.push({
        quoteId: quote.id,
        duplicateOf: canonical,
        rule: "EXPLICIT_COPY_REFERENCE",
        fingerprint: fingerprint.hash,
        reason: `${quote.id} declara ser copia de ${quote.copyOf}; se excluye del ranking y conserva la trazabilidad de ${canonical}.`,
      });
      continue;
    }

    const existing = seenByCanonical.get(fingerprint.canonical);
    if (existing) {
      canonicalByQuote.set(quote.id, existing);
      duplicates.push({
        quoteId: quote.id,
        duplicateOf: existing,
        rule: "NORMALIZED_FINGERPRINT",
        fingerprint: fingerprint.hash,
        reason: `${quote.id} coincide con ${existing} en potencia, unidad, régimen, precio, moneda, entrega y garantía (huella ${fingerprint.hash}).`,
      });
      continue;
    }

    seenByCanonical.set(fingerprint.canonical, quote.id);
    canonicalByQuote.set(quote.id, quote.id);
  }

  return duplicates;
}

export function detectMissingFields(quotes: ParsedQuote[]): MissingField[] {
  const missing: MissingField[] = [];

  for (const quote of quotes) {
    const powerIsRequestedShape =
      quote.powerValue.value !== null &&
      quote.powerUnit.value === "kW" &&
      quote.powerRegime.value === "COP";

    if (!powerIsRequestedShape) {
      const declaredPower =
        quote.powerValue.value !== null
          ? `${quote.powerValue.rawSnippet || "potencia declarada"}`
          : "sin potencia declarada";
      missing.push({
        id: `MISSING-${quote.id}-powerKwCop`,
        quoteId: quote.id,
        field: "powerKwCop",
        label: "Potencia continua en kW COP",
        reason: `No se declaró potencia en kW COP (${declaredPower}); no se asume equivalencia entre kVA y kW ni entre PRP/ESP y COP.`,
        rawSnippet:
          quote.powerValue.rawSnippet ||
          quote.powerUnit.rawSnippet ||
          quote.powerRegime.rawSnippet ||
          null,
        severity: "BLOCKING",
      });
    }

    if (quote.priceOriginal.value === null) {
      missing.push({
        id: `MISSING-${quote.id}-priceOriginal`,
        quoteId: quote.id,
        field: "priceOriginal",
        label: "Precio original",
        reason: "No se identificó un monto de precio en la cotización.",
        rawSnippet: quote.priceOriginal.rawSnippet || null,
        severity: "BLOCKING",
      });
    } else if (quote.currency.value === "UNKNOWN") {
      missing.push({
        id: `MISSING-${quote.id}-currency`,
        quoteId: quote.id,
        field: "currency",
        label: "Moneda",
        reason:
          "Se identificó un monto, pero no una moneda USD/EUR verificable.",
        rawSnippet: quote.currency.rawSnippet || null,
        severity: "BLOCKING",
      });
    }

    if (quote.deliveryDays.value === null) {
      missing.push({
        id: `MISSING-${quote.id}-deliveryDays`,
        quoteId: quote.id,
        field: "deliveryDays",
        label: "Plazo de entrega",
        reason: "No se indicó un plazo de entrega en días.",
        rawSnippet: quote.deliveryDays.rawSnippet || null,
        severity: "INCOMPLETE",
      });
    }

    if (quote.warrantyMonths.value === null) {
      const explicitlyNotIndicated = /no\s+indicad|no\s+especificad|sin\s+garant/i.test(
        quote.warrantyMonths.rawSnippet,
      );
      missing.push({
        id: `MISSING-${quote.id}-warrantyMonths`,
        quoteId: quote.id,
        field: "warrantyMonths",
        label: "Garantía",
        reason: explicitlyNotIndicated
          ? "El proveedor indica que la garantía no fue indicada; se requiere confirmar plazo y condiciones."
          : "No se menciona garantía en la cotización; se requiere confirmar plazo y condiciones.",
        rawSnippet: quote.warrantyMonths.rawSnippet || null,
        severity: "INCOMPLETE",
      });
    }
  }

  return missing;
}
