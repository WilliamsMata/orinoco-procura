import type {
  Currency,
  Evidence,
  ParsedQuote,
  PowerRegime,
  PowerUnit,
  Traceable,
} from "./schemas";

const NUMBER_SOURCE = String.raw`\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?|\d+(?:[.,]\d+)?`;
const CURRENCY_TOKEN = String.raw`US\$|USD|EUR|€|\$|d[oó]lares?|euros?`;

const HEADER_RE =
  /^\s*(cotizaci[oó]n|proveedor|oferta|quote)\s+([A-Za-z0-9][A-Za-z0-9._-]*)\s*[:.\-–]\s*(.*)$/i;
const POWER_RE = new RegExp(
  `(${NUMBER_SOURCE})\\s*(kVA|kW)(?![a-z])\\s*(?:[\\s,;:/()\\-–]*?)(COP|PRP|ESP)?(?![a-z])`,
  "i",
);
const PRICE_CURRENCY_FIRST_RE = new RegExp(
  `(${CURRENCY_TOKEN})\\s*(${NUMBER_SOURCE})`,
  "i",
);
const PRICE_CURRENCY_LAST_RE = new RegExp(
  `(${NUMBER_SOURCE})\\s*(${CURRENCY_TOKEN})`,
  "i",
);
const DELIVERY_FORWARD_RE =
  /(?:entrega|plazo(?:\s+de\s+entrega)?)[^.;\n]{0,30}?(\d{1,3})\s*(d[ií]as?)/i;
const DELIVERY_REVERSE_RE = /(\d{1,3})\s*(d[ií]as?)\s+(?:de\s+)?entrega/i;
const WARRANTY_NONE_RE =
  /garant[ií]a\s*(?:no|sin)\s*(?:indicad[ao]|especificad[ao]|informad[ao]|declarad[ao])|sin\s+garant[ií]a/i;
const WARRANTY_FORWARD_RE =
  /garant[ií]a[^.;\n]{0,35}?(\d{1,3})\s*(mes(?:es)?|años?)/i;
const WARRANTY_REVERSE_RE =
  /(\d{1,3})\s*(mes(?:es)?|años?)\s+(?:de\s+)?garant[ií]a/i;
const COPY_RE =
  /(?:copia\s+(?:exacta|literal|id[eé]ntica)\s+(?:de|a)|id[eé]ntic[ao]\s+a|igual\s+a|mismo\s+contenido\s+(?:de|que))\s*(?:la\s+)?(?:cotizaci[oó]n|proveedor|oferta)?\s*([A-Za-z0-9._-]+)/i;

interface QuoteBlock {
  id: string;
  supplierName: string;
  headerSnippet: string;
  lines: string[];
  isAuto: boolean;
}

export interface ParseResult {
  quotes: ParsedQuote[];
  warnings: string[];
}

export function parseLocalizedNumber(raw: string): number | null {
  let value = raw.replace(/[\s\u00a0]/g, "").trim();
  if (!value) {
    return null;
  }

  const lastDot = value.lastIndexOf(".");
  const lastComma = value.lastIndexOf(",");

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalSeparator = lastDot > lastComma ? "." : ",";
    const thousandsSeparator = decimalSeparator === "." ? "," : ".";
    value = value.split(thousandsSeparator).join("");
    value = value.replace(decimalSeparator, ".");
  } else if (lastDot !== -1 || lastComma !== -1) {
    const separator = lastDot !== -1 ? "." : ",";
    const parts = value.split(separator);
    const isThousands =
      parts.length > 1 && parts.slice(1).every((part) => part.length === 3);

    value = isThousands ? parts.join("") : value.replace(separator, ".");
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function traceable<T>(
  value: T,
  rawSnippet: string,
  quoteId: string,
  supplierName: string,
): Traceable<T> {
  return {
    value,
    rawSnippet,
    sourceId: quoteId,
    sourceLabel: supplierName,
  };
}

function detectCurrency(token: string): Currency {
  if (/EUR|€|euros?/i.test(token)) {
    return "EUR";
  }
  if (/USD|US\$|\$|d[oó]lares?/i.test(token)) {
    return "USD";
  }
  return "UNKNOWN";
}

function autoQuoteId(index: number): string {
  if (index < 26) {
    return String.fromCharCode(65 + index);
  }
  return `Q${index + 1}`;
}

function blockHasPowerAndPrice(block: QuoteBlock): boolean {
  const text = block.lines.join(" ");
  return (
    new RegExp(`(${NUMBER_SOURCE})\\s*(kVA|kW)`, "i").test(text) &&
    new RegExp(
      `(?:${CURRENCY_TOKEN})\\s*(?:${NUMBER_SOURCE})|(?:${NUMBER_SOURCE})\\s*(?:${CURRENCY_TOKEN})`,
      "i",
    ).test(text)
  );
}

function hasQuoteSignal(text: string): boolean {
  return (
    new RegExp(`(${NUMBER_SOURCE})\\s*(kVA|kW)`, "i").test(text) ||
    new RegExp(
      `(?:${CURRENCY_TOKEN})\\s*(?:${NUMBER_SOURCE})|(?:${NUMBER_SOURCE})\\s*(?:${CURRENCY_TOKEN})`,
      "i",
    ).test(text) ||
    COPY_RE.test(text)
  );
}

function lineLooksLikeQuote(line: string): boolean {
  return hasQuoteSignal(line);
}

function evidenceFrom<T>(field: string, value: Traceable<T>): Evidence | null {
  if (!value.rawSnippet) {
    return null;
  }
  return {
    field,
    rawSnippet: value.rawSnippet,
    sourceId: value.sourceId,
    sourceLabel: value.sourceLabel,
    ...(value.inheritedFrom ? { inheritedFrom: value.inheritedFrom } : {}),
  };
}

/**
 * Rebuilds field-level evidence while preserving provenance entries that
 * cannot be derived from a single traceable field (supplier and copy reference).
 */
export function buildQuoteEvidence(quote: ParsedQuote): Evidence[] {
  const preserved = quote.sourceEvidence.filter(
    (entry) => entry.field === "supplierName" || entry.field === "copyOf",
  );
  const fields: Array<[string, Traceable<unknown>]> = [
    ["powerValue", quote.powerValue],
    ["powerUnit", quote.powerUnit],
    ["powerRegime", quote.powerRegime],
    ["priceOriginal", quote.priceOriginal],
    ["currency", quote.currency],
    ["deliveryDays", quote.deliveryDays],
    ["warrantyMonths", quote.warrantyMonths],
  ];

  return [
    ...preserved,
    ...fields
      .map(([field, value]) => evidenceFrom(field, value))
      .filter((entry): entry is Evidence => entry !== null),
  ];
}

function extractQuote(block: QuoteBlock): ParsedQuote {
  const quoteId = block.id;
  const supplierName = block.supplierName;
  const rawText = block.lines.join(" ").replace(/\s+/g, " ").trim();

  const powerMatch = rawText.match(POWER_RE);
  const powerValue = powerMatch ? parseLocalizedNumber(powerMatch[1]) : null;
  const powerUnit: PowerUnit = powerMatch
    ? powerMatch[2].toLowerCase() === "kva"
      ? "kVA"
      : "kW"
    : "UNKNOWN";

  let powerRegime: PowerRegime = powerMatch?.[3]
    ? (powerMatch[3].toUpperCase() as PowerRegime)
    : "UNKNOWN";
  let powerSnippet = powerMatch?.[0].trim() ?? "";
  let regimeSnippet = powerMatch?.[3] ? powerMatch[0].trim() : "";

  if (!powerRegime && powerMatch && powerMatch.index !== undefined) {
    const windowStart = Math.max(0, powerMatch.index - 40);
    const before = rawText.slice(windowStart, powerMatch.index);
    const regimeBefore = before.match(/\b(COP|PRP|ESP)\b[^.;,]{0,18}$/i);
    if (regimeBefore?.index !== undefined) {
      powerRegime = regimeBefore[1].toUpperCase() as PowerRegime;
      const start = windowStart + regimeBefore.index;
      const end = powerMatch.index + powerMatch[0].length;
      regimeSnippet = rawText.slice(start, end).trim();
      powerSnippet = regimeSnippet;
    }
  }

  const currencyFirst = rawText.match(PRICE_CURRENCY_FIRST_RE);
  const currencyLast = currencyFirst
    ? null
    : rawText.match(PRICE_CURRENCY_LAST_RE);
  const priceMatch = currencyFirst ?? currencyLast;
  const currencyToken = currencyFirst?.[1] ?? currencyLast?.[2] ?? "";
  const amountToken = currencyFirst?.[2] ?? currencyLast?.[1] ?? "";
  const priceValue = amountToken ? parseLocalizedNumber(amountToken) : null;
  const priceSnippet = priceMatch?.[0].trim() ?? "";
  const currency = priceMatch ? detectCurrency(currencyToken) : "UNKNOWN";

  const deliveryMatch =
    rawText.match(DELIVERY_FORWARD_RE) ?? rawText.match(DELIVERY_REVERSE_RE);
  const deliveryDays = deliveryMatch
    ? Number.parseInt(deliveryMatch[1], 10)
    : null;
  const deliverySnippet = deliveryMatch?.[0].trim() ?? "";

  let warrantyMonths: number | null = null;
  let warrantySnippet = "";
  const warrantyNone = rawText.match(WARRANTY_NONE_RE);
  if (warrantyNone) {
    warrantySnippet = warrantyNone[0].trim();
  } else {
    const warrantyMatch =
      rawText.match(WARRANTY_FORWARD_RE) ??
      rawText.match(WARRANTY_REVERSE_RE);
    if (warrantyMatch) {
      const quantity = Number.parseInt(warrantyMatch[1], 10);
      warrantyMonths = /^a/i.test(warrantyMatch[2])
        ? quantity * 12
        : quantity;
      warrantySnippet = warrantyMatch[0].trim();
    } else {
      const mention = rawText.match(/garant[ií]a/i);
      warrantySnippet = mention?.[0] ?? "";
    }
  }

  const copyMatch = rawText.match(COPY_RE);
  const copyOf = copyMatch ? copyMatch[1].toUpperCase() : null;
  const copySnippet = copyMatch?.[0].trim() ?? "";

  const quote: ParsedQuote = {
    id: quoteId,
    supplierName,
    powerValue: traceable(powerValue, powerSnippet, quoteId, supplierName),
    powerUnit: traceable(powerUnit, powerMatch?.[0].trim() ?? "", quoteId, supplierName),
    powerRegime: traceable(
      powerRegime,
      regimeSnippet,
      quoteId,
      supplierName,
    ),
    priceOriginal: traceable(
      priceValue,
      priceSnippet,
      quoteId,
      supplierName,
    ),
    currency: traceable(currency, priceSnippet, quoteId, supplierName),
    deliveryDays: traceable(
      deliveryDays,
      deliverySnippet,
      quoteId,
      supplierName,
    ),
    warrantyMonths: traceable(
      warrantyMonths,
      warrantySnippet,
      quoteId,
      supplierName,
    ),
    rawText,
    sourceEvidence: [
      {
        field: "supplierName",
        rawSnippet: block.headerSnippet || rawText,
        sourceId: quoteId,
        sourceLabel: supplierName,
      },
      ...(copyOf
        ? [
            {
              field: "copyOf",
              rawSnippet: copySnippet,
              sourceId: quoteId,
              sourceLabel: supplierName,
            },
          ]
        : []),
    ],
    copyOf,
  };

  quote.sourceEvidence = buildQuoteEvidence(quote);
  return quote;
}

export function parseQuotes(rawText: string): ParseResult {
  const warnings: string[] = [];
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();

  if (!normalized) {
    return {
      quotes: [],
      warnings: ["No se recibió texto de cotizaciones para analizar."],
    };
  }

  const lines = normalized.split("\n");
  const blocks: QuoteBlock[] = [];
  const usedIds = new Set<string>();
  let current: QuoteBlock | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      current = null;
      continue;
    }

    const header = line.match(HEADER_RE);

    if (header) {
      const label = header[2].trim();
      let id = label.toUpperCase();

      if (usedIds.has(id)) {
        warnings.push(
          `La etiqueta ${label} está repetida; se conservará como ${id}-DUP.`,
        );
        id = `${id}-DUP`;
      }
      usedIds.add(id);

      current = {
        id,
        supplierName: `Proveedor ${label}`,
        headerSnippet: `${header[1]} ${label}`,
        lines: [line],
        isAuto: false,
      };
      blocks.push(current);
      continue;
    }

    if (!current) {
      current = {
        id: "",
        supplierName: "",
        headerSnippet: line,
        lines: [line],
        isAuto: true,
      };
      blocks.push(current);
      continue;
    }

    if (
      current.isAuto &&
      blockHasPowerAndPrice(current) &&
      lineLooksLikeQuote(line)
    ) {
      current = {
        id: "",
        supplierName: "",
        headerSnippet: line,
        lines: [line],
        isAuto: true,
      };
      blocks.push(current);
      continue;
    }

    current.lines.push(line);
  }

  const usableBlocks = blocks.filter((block) =>
    hasQuoteSignal(block.lines.join(" ")),
  );
  const ignoredCount = blocks.length - usableBlocks.length;

  if (usableBlocks.length === 0) {
    return {
      quotes: [],
      warnings: [
        "No se detectaron datos de cotización (potencia, precio o referencia de copia) en el texto.",
      ],
    };
  }

  if (ignoredCount > 0) {
    warnings.push(
      `Se ignoraron ${ignoredCount} fragmento(s) sin datos de cotización.`,
    );
  }

  const autoBlocks = usableBlocks.filter((block) => block.isAuto);
  if (autoBlocks.length > 0) {
    let autoIndex = 0;
    for (const block of autoBlocks) {
      let id = autoQuoteId(autoIndex);
      autoIndex += 1;
      while (usedIds.has(id)) {
        id = autoQuoteId(autoIndex);
        autoIndex += 1;
      }
      usedIds.add(id);
      block.id = id;
      block.supplierName = `Proveedor ${id}`;
    }
    warnings.push(
      `Se asignaron etiquetas automáticas a ${autoBlocks.length} cotización(es) sin encabezado.`,
    );
  }

  const quotes = usableBlocks.map((block) => extractQuote(block));
  return { quotes, warnings };
}

function inheritTraceable<T>(
  field: Traceable<T>,
  immediateSourceId: string,
): Traceable<T> {
  return {
    ...field,
    inheritedFrom: field.inheritedFrom ?? immediateSourceId,
  };
}

/**
 * Resolves explicit "copia exacta de X" references after all blocks have been
 * parsed. Inherited fields keep the original source id and add inheritedFrom.
 */
export function resolveCopyReferences(
  quotes: ParsedQuote[],
  warnings: string[] = [],
): ParsedQuote[] {
  const byId = new Map(quotes.map((quote) => [quote.id, quote]));
  const resolved = new Map<string, ParsedQuote>();
  const resolving = new Set<string>();

  const resolveQuote = (quote: ParsedQuote): ParsedQuote => {
    if (!quote.copyOf) {
      return quote;
    }

    const cached = resolved.get(quote.id);
    if (cached) {
      return cached;
    }

    if (resolving.has(quote.id)) {
      warnings.push(
        `Se detectó una referencia circular de copia en la cotización ${quote.id}.`,
      );
      return quote;
    }

    const target = byId.get(quote.copyOf.toUpperCase());
    if (!target) {
      warnings.push(
        `La cotización ${quote.id} referencia una copia de ${quote.copyOf}, pero esa cotización no existe.`,
      );
      return quote;
    }

    resolving.add(quote.id);
    const resolvedTarget = resolveQuote(target);
    const inherited: ParsedQuote = {
      ...quote,
      powerValue: inheritTraceable(resolvedTarget.powerValue, resolvedTarget.id),
      powerUnit: inheritTraceable(resolvedTarget.powerUnit, resolvedTarget.id),
      powerRegime: inheritTraceable(
        resolvedTarget.powerRegime,
        resolvedTarget.id,
      ),
      priceOriginal: inheritTraceable(
        resolvedTarget.priceOriginal,
        resolvedTarget.id,
      ),
      currency: inheritTraceable(resolvedTarget.currency, resolvedTarget.id),
      deliveryDays: inheritTraceable(
        resolvedTarget.deliveryDays,
        resolvedTarget.id,
      ),
      warrantyMonths: inheritTraceable(
        resolvedTarget.warrantyMonths,
        resolvedTarget.id,
      ),
    };
    inherited.sourceEvidence = buildQuoteEvidence(inherited);
    resolving.delete(quote.id);
    resolved.set(quote.id, inherited);
    return inherited;
  };

  return quotes.map((quote) => resolveQuote(quote));
}
