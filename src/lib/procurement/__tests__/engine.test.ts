import { describe, expect, it } from "vitest";
import {
  ALTERNATIVE_CASE_TEXT,
  getBaseCaseInput,
  parseLocalizedNumber,
  parseQuotes,
  runProcurementAnalysis,
  type AnalysisResult,
  type EvaluatedQuote,
} from "@/lib/procurement";

const FIXED_NOW = new Date("2026-12-04T12:00:00.000Z");

function analyzeBase(): AnalysisResult {
  return runProcurementAnalysis(getBaseCaseInput(), { now: FIXED_NOW });
}

function quoteById(
  analysis: AnalysisResult,
  id: string,
): EvaluatedQuote {
  const quote = analysis.quotes.find((item) => item.id === id);
  if (!quote) {
    throw new Error(`No se encontró la cotización ${id}`);
  }
  return quote;
}

describe("parser determinista", () => {
  it("extrae A, B, C y A2 con trazabilidad a la fuente", () => {
    const analysis = analyzeBase();
    expect(analysis.quotes).toHaveLength(4);

    const a = quoteById(analysis, "A");
    expect(a.powerValue.value).toBe(1200);
    expect(a.powerUnit.value).toBe("kW");
    expect(a.powerRegime.value).toBe("COP");
    expect(a.priceOriginal.value).toBe(185000);
    expect(a.currency.value).toBe("USD");
    expect(a.deliveryDays.value).toBe(21);
    expect(a.warrantyMonths.value).toBe(12);
    expect(a.powerValue.sourceId).toBe("A");
    expect(a.powerValue.sourceLabel).toBe("Proveedor A");
    expect(a.rawText).toContain(a.powerValue.rawSnippet);
    expect(a.rawText).toContain(a.priceOriginal.rawSnippet);

    const b = quoteById(analysis, "B");
    expect(b.powerValue.value).toBe(1500);
    expect(b.powerUnit.value).toBe("kVA");
    expect(b.powerRegime.value).toBe("PRP");
    expect(b.priceOriginal.value).toBe(160000);
    expect(b.currency.value).toBe("USD");
    expect(b.deliveryDays.value).toBe(14);
    expect(b.warrantyMonths.value).toBeNull();
    expect(b.warrantyMonths.rawSnippet).toBe("");
    expect(b.rawText).toContain(b.powerValue.rawSnippet);

    const c = quoteById(analysis, "C");
    expect(c.powerValue.value).toBe(1250);
    expect(c.powerUnit.value).toBe("kW");
    expect(c.powerRegime.value).toBe("COP");
    expect(c.currency.value).toBe("EUR");
    expect(c.warrantyMonths.value).toBeNull();
    expect(c.warrantyMonths.rawSnippet).toContain("garantía no indicada");

    const a2 = quoteById(analysis, "A2");
    expect(a2.copyOf).toBe("A");
    expect(a2.powerValue.value).toBe(1200);
    expect(a2.priceOriginal.value).toBe(185000);
    expect(a2.powerValue.sourceId).toBe("A");
    expect(a2.powerValue.inheritedFrom).toBe("A");
    expect(a2.rawText).toContain("copia exacta de A");
    expect(
      a2.sourceEvidence.some(
        (entry) =>
          entry.field === "copyOf" && entry.rawSnippet.includes("copia exacta"),
      ),
    ).toBe(true);

    for (const quote of analysis.quotes) {
      expect(quote.powerValue.sourceId.length).toBeGreaterThan(0);
      expect(quote.powerValue.sourceLabel.length).toBeGreaterThan(0);
      expect(quote.sourceEvidence.length).toBeGreaterThan(0);
    }
  });

  it("normaliza separadores de miles y variaciones de texto libre", () => {
    expect(parseLocalizedNumber("1.200")).toBe(1200);
    expect(parseLocalizedNumber("1,200")).toBe(1200);
    expect(parseLocalizedNumber("185.000")).toBe(185000);
    expect(parseLocalizedNumber("1.200,50")).toBe(1200.5);
    expect(parseLocalizedNumber("1,200.50")).toBe(1200.5);

    const parsed = parseQuotes(
      "Proveedor Norte: 1,200 kW COP, USD 185,000, entrega 21 días, garantía 2 años",
    );
    expect(parsed.quotes[0].id).toBe("NORTE");
    expect(parsed.quotes[0].powerValue.value).toBe(1200);
    expect(parsed.quotes[0].priceOriginal.value).toBe(185000);
    expect(parsed.quotes[0].warrantyMonths.value).toBe(24);
  });

  it("acepta texto libre sin etiquetas separado por párrafos", () => {
    const parsed = parseQuotes(
      [
        "El proveedor A ofrece un generador de 1.200 kW COP por USD 185.000.",
        "Entrega 21 días, garantía 12 meses.",
        "",
        "El proveedor B ofrece un generador de 1.500 kVA PRP por USD 160.000.",
        "Entrega 14 días.",
      ].join("\n"),
    );

    expect(parsed.quotes).toHaveLength(2);
    expect(parsed.quotes[0].id).toBe("A");
    expect(parsed.quotes[0].powerValue.value).toBe(1200);
    expect(parsed.quotes[0].priceOriginal.value).toBe(185000);
    expect(parsed.quotes[1].id).toBe("B");
    expect(parsed.quotes[1].powerUnit.value).toBe("kVA");
    expect(parsed.quotes[1].warrantyMonths.value).toBeNull();
  });

  it("no convierte texto sin datos de cotización en una cotización fantasma", () => {
    const parsed = parseQuotes("Hola, ¿cómo estás?");
    expect(parsed.quotes).toHaveLength(0);
    expect(parsed.warnings.join(" ")).toContain(
      "No se detectaron datos de cotización",
    );

    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: "Hola, ¿cómo estás?",
      },
      { now: FIXED_NOW },
    );
    expect(analysis.quotes).toHaveLength(0);
    expect(analysis.comparison.counts.totalQuotes).toBe(0);
    expect(analysis.drafts).toHaveLength(0);
  });
});

describe("motor determinista de evaluación", () => {
  it("detecta A2 como duplicado exacto de A y la excluye del ranking", () => {
    const analysis = analyzeBase();
    const a2 = quoteById(analysis, "A2");

    expect(analysis.duplicates).toHaveLength(1);
    expect(analysis.duplicates[0]).toMatchObject({
      quoteId: "A2",
      duplicateOf: "A",
      rule: "EXPLICIT_COPY_REFERENCE",
    });
    expect(a2.status).toBe("DUPLICATE");
    expect(a2.rank).toBeNull();
    expect(analysis.comparison.ranking).toEqual(["A", "C"]);
    expect(analysis.comparison.ranking).not.toContain("A2");
    expect(analysis.comparison.winnerId).toBe("A");
  });

  it("cuenta comparables, bloqueadas y duplicadas sin solapamientos", () => {
    const analysis = analyzeBase();
    const { counts } = analysis.comparison;

    expect(counts).toEqual({
      totalQuotes: 4,
      comparableCount: 2,
      nonComparableCount: 1,
      duplicateCount: 1,
    });
    expect(
      counts.comparableCount +
        counts.nonComparableCount +
        counts.duplicateCount,
    ).toBe(counts.totalQuotes);
    expect(analysis.comparison.comparableQuoteIds).toEqual(["A", "C"]);
    expect(analysis.comparison.excluded.map((item) => item.quoteId)).toEqual([
      "B",
    ]);
    expect(analysis.duplicates.map((duplicate) => duplicate.quoteId)).toEqual([
      "A2",
    ]);
  });

  it("detecta duplicados por huella normalizada con contenido idéntico", () => {
    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: [
          "Cotización A: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses",
          "Cotización A2: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses",
        ].join("\n"),
      },
      { now: FIXED_NOW },
    );

    expect(analysis.duplicates[0]).toMatchObject({
      quoteId: "A2",
      duplicateOf: "A",
      rule: "NORMALIZED_FINGERPRINT",
    });
    expect(analysis.quotes.find((quote) => quote.id === "A2")?.status).toBe(
      "DUPLICATE",
    );
    expect(analysis.comparison.ranking).toEqual(["A"]);
  });

  it("convierte C exactamente a USD y detecta su garantía faltante", () => {
    const analysis = analyzeBase();
    const c = quoteById(analysis, "C");

    expect(c.priceOriginal.value).toBe(170000);
    expect(c.currency.value).toBe("EUR");
    expect(c.priceUsd).toBe(187000);
    expect(c.status).toBe("COMPARABLE_INCOMPLETE");
    expect(c.rank).toBe(2);

    const missingWarranty = analysis.missingFields.find(
      (field) =>
        field.quoteId === "C" && field.field === "warrantyMonths",
    );
    expect(missingWarranty).toBeDefined();
    expect(missingWarranty?.rawSnippet).toContain("garantía no indicada");
    expect(
      analysis.auditLog.some(
        (entry) =>
          entry.step === "CURRENCY_CONVERSION" &&
          entry.quoteId === "C" &&
          entry.result.includes("187.000"),
      ),
    ).toBe(true);
  });

  it("ordena las completas antes que las incompletas para que la Mejor opción sea la #1", () => {
    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: [
          "Cotización A: 1.200 kW COP, USD 150.000, entrega 21 días, garantía no indicada",
          "Cotización B: 1.300 kW COP, USD 200.000, entrega 20 días, garantía 12 meses",
        ].join("\n"),
      },
      { now: FIXED_NOW },
    );
    const a = quoteById(analysis, "A");
    const b = quoteById(analysis, "B");

    expect(a.status).toBe("COMPARABLE_INCOMPLETE");
    expect(a.rank).toBe(2);
    expect(b.status).toBe("COMPARABLE_BEST");
    expect(b.rank).toBe(1);
    expect(analysis.comparison.ranking).toEqual(["B", "A"]);
    expect(analysis.comparison.winnerId).toBe("B");
  });

  it("bloquea estrictamente B por kVA PRP y no la deja ganar aunque sea más barata en USD", () => {
    const analysis = analyzeBase();
    const b = quoteById(analysis, "B");

    expect(b.powerValue.value).toBe(1500);
    expect(b.powerUnit.value).toBe("kVA");
    expect(b.powerRegime.value).toBe("PRP");
    expect(b.status).toBe("NOT_COMPARABLE_POWER_UNIT");
    expect(b.priceUsd).toBe(160000);
    expect(b.priceUsd).toBeLessThan(quoteById(analysis, "A").priceUsd ?? 0);
    expect(b.isComparable).toBe(false);
    expect(b.awardable).toBe(false);
    expect(b.rank).toBeNull();
    expect(analysis.comparison.ranking).not.toContain("B");
    expect(analysis.comparison.winnerId).toBe("A");
    expect(b).not.toHaveProperty("powerKwCop");

    const missingFieldsForB = analysis.missingFields
      .filter((field) => field.quoteId === "B")
      .map((field) => field.field);
    expect(missingFieldsForB).toContain("powerKwCop");
    expect(missingFieldsForB).toContain("warrantyMonths");

    expect(
      analysis.auditLog.some(
        (entry) =>
          entry.quoteId === "B" &&
          entry.ruleApplied === "NO_KVA_TO_KW_ASSUMPTION",
      ),
    ).toBe(true);
  });

  it("marca bajo mínimo con entrada de auditoría y borrador de alternativa", () => {
    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: ALTERNATIVE_CASE_TEXT,
      },
      { now: FIXED_NOW },
    );
    const b = quoteById(analysis, "B");
    const a = quoteById(analysis, "A");
    const draftB = analysis.drafts.find((draft) => draft.quoteId === "B");

    expect(b.powerValue.value).toBe(1100);
    expect(b.powerUnit.value).toBe("kW");
    expect(b.powerRegime.value).toBe("COP");
    expect(b.status).toBe("BELOW_MIN_POWER");
    expect(b.isComparable).toBe(false);
    expect(b.rank).toBeNull();
    expect(analysis.comparison.ranking).not.toContain("B");
    expect(analysis.comparison.winnerId).toBe("A");
    expect(a.priceUsd).toBe(165000);

    expect(draftB?.status).toBe("DRAFT_ONLY");
    expect(draftB?.requiresHumanReview).toBe(true);
    expect(draftB?.body).toContain(
      "la oferta de 1.100 kW COP no alcanza el mínimo solicitado de 1.200 kW COP",
    );
    expect(draftB?.body).toContain("equipo alternativo");
    expect(draftB?.body).not.toContain("factor de potencia");
    expect(draftB?.body).not.toContain("kVA PRP");

    expect(
      analysis.auditLog.some(
        (entry) =>
          entry.step === "POWER_RULE" &&
          entry.quoteId === "B" &&
          entry.ruleApplied === "MINIMUM_CONTINUOUS_POWER_CHECK" &&
          entry.result.includes("Bajo mínimo"),
      ),
    ).toBe(true);
    expect(
      analysis.auditLog.some((entry) =>
        entry.result.includes("BELOW_MIN_POWER"),
      ),
    ).toBe(false);
  });

  it("pide confirmar potencia continua COP, sin kVA PRP ni factor de potencia, para kW ESP", () => {
    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: [
          "Cotización A: 1.300 kW COP, EUR 150,000, entrega 30 días, garantía 18 meses",
          "Cotización D: 1.400 kW ESP, USD 210.000, entrega 25 días, garantía 12 meses",
        ].join("\n"),
      },
      { now: FIXED_NOW },
    );
    const d = quoteById(analysis, "D");
    const draftD = analysis.drafts.find((draft) => draft.quoteId === "D");

    expect(d.powerUnit.value).toBe("kW");
    expect(d.powerRegime.value).toBe("ESP");
    expect(d.status).toBe("NOT_COMPARABLE_POWER_REGIME");
    expect(draftD?.status).toBe("DRAFT_ONLY");
    expect(draftD?.requiresHumanReview).toBe(true);
    expect(draftD?.body).toContain("potencia continua real");
    expect(draftD?.body).toContain("régimen COP (no ESP)");
    expect(draftD?.body).toContain("1.400 kW ESP");
    expect(draftD?.body).not.toContain("kVA PRP");
    expect(draftD?.body).not.toContain("factor de potencia");
  });

  it("genera borradores solo para B y C, en DRAFT_ONLY, y un audit log completo", () => {
    const analysis = analyzeBase();

    expect(analysis.drafts.map((draft) => draft.quoteId)).toEqual(["B", "C"]);
    expect(analysis.drafts.every((draft) => draft.status === "DRAFT_ONLY")).toBe(
      true,
    );
    expect(
      analysis.drafts.every((draft) => draft.requiresHumanReview === true),
    ).toBe(true);
    expect(analysis.drafts.map((draft) => draft.quoteId)).not.toContain("A");
    expect(analysis.drafts.map((draft) => draft.quoteId)).not.toContain("A2");

    const draftB = analysis.drafts.find((draft) => draft.quoteId === "B");
    expect(draftB?.body).toContain("capacidad continua real");
    expect(draftB?.body).toContain("kW COP");
    expect(draftB?.body).toContain("factor de potencia");
    expect(draftB?.body).toContain("ficha técnica");
    expect(draftB?.body).toContain("garantía");

    const draftC = analysis.drafts.find((draft) => draft.quoteId === "C");
    expect(draftC?.subject).toBe(
      "Aclaración de garantía — Cotización C (1.250 kW COP)",
    );
    expect(draftC?.body).toContain("garantía");
    expect(draftC?.body).toContain("35 días");

    const steps = new Set(analysis.auditLog.map((entry) => entry.step));
    expect([...steps]).toEqual(
      expect.arrayContaining([
        "EXTRACTION",
        "DEDUPLICATION",
        "VALIDATION",
        "CURRENCY_CONVERSION",
        "POWER_RULE",
        "RECOMMENDATION",
      ]),
    );
    expect(
      analysis.auditLog.every((entry) =>
        [entry.id, entry.timestamp, entry.ruleApplied, entry.result, entry.reason].every(
          (value) => value.length > 0,
        ),
      ),
    ).toBe(true);
    expect(
      analysis.auditLog.find((entry) => entry.step === "RECOMMENDATION")
        ?.result,
    ).toContain("A");
    expect(analysis.executionMeta.modeExecuted).toBe("deterministic");
    expect(analysis.executionMeta.tokens.total).toBe(0);
    expect(analysis.executionMeta.estimatedCostUsd).toBe(0);
    expect(analysis.reportMarkdown).toContain("187.000");
    expect(analysis.reportMarkdown).toContain("DRAFT_ONLY");
  });

  it("adapta asunto y encabezado cuando falta el precio o varios datos comerciales", () => {
    const analysis = runProcurementAnalysis(
      {
        ...getBaseCaseInput(),
        rawQuotesText: [
          "Cotización A: 1.300 kW COP, EUR 150,000, entrega 30 días, garantía 18 meses",
          "Cotización E: 1.250 kW COP, entrega 20 días, garantía 12 meses",
          "Cotización F: 1.250 kW COP, entrega 20 días",
        ].join("\n"),
      },
      { now: FIXED_NOW },
    );

    const draftE = analysis.drafts.find((draft) => draft.quoteId === "E");
    expect(draftE?.subject).toBe(
      "Aclaración de precio — Cotización E (1.250 kW COP)",
    );
    expect(draftE?.body).toContain(
      "(sin precio indicado; entrega 20 días)",
    );
    expect(draftE?.body).not.toContain("(—; entrega");

    const draftF = analysis.drafts.find((draft) => draft.quoteId === "F");
    expect(draftF?.subject).toBe(
      "Aclaración de información comercial — Cotización F (1.250 kW COP)",
    );
    expect(draftF?.body).toContain(
      "(sin precio indicado; entrega 20 días)",
    );
    expect(draftF?.body).toContain("Precio original");
    expect(draftF?.body).toContain("Garantía");
  });
});
