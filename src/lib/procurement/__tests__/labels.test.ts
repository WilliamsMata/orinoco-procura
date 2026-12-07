import { describe, expect, it } from "vitest";
import {
  missingFieldPhrase,
  warrantyCaveat,
  warrantyShortLabel,
  warrantyState,
} from "@/lib/procurement/labels";
import type { EvaluatedQuote, MissingField } from "@/lib/procurement/schemas";

function withWarranty(
  value: number | null,
  rawSnippet: string,
): Pick<EvaluatedQuote, "warrantyMonths"> {
  return {
    warrantyMonths: {
      value,
      rawSnippet,
      sourceId: "A",
      sourceLabel: "Proveedor A",
    },
  };
}

describe("etiquetas de garantía", () => {
  it("mantiene los meses cuando la garantía está indicada", () => {
    const quote = withWarranty(12, "garantía 12 meses");
    expect(warrantyState(quote)).toBe("indicated");
    expect(warrantyShortLabel(quote)).toBe("12 meses");
    expect(warrantyCaveat(quote)).toBeNull();
  });

  it("distingue 'no indicada' de una negativa explícita", () => {
    const notIndicated = withWarranty(null, "garantía no indicada");
    const explicitNo = withWarranty(null, "sin garantía");

    expect(warrantyState(notIndicated)).toBe("not_indicated");
    expect(warrantyShortLabel(notIndicated)).toBe("No indicada");
    expect(warrantyCaveat(notIndicated)).toBe("garantía no indicada");

    expect(warrantyState(explicitNo)).toBe("explicit_no");
    expect(warrantyShortLabel(explicitNo)).toBe("Sin garantía");
    expect(warrantyCaveat(explicitNo)).toBe("sin garantía");
  });

  it("trata la ausencia de mención como información no indicada", () => {
    const quote = withWarranty(null, "");
    expect(warrantyState(quote)).toBe("not_indicated");
    expect(warrantyShortLabel(quote)).toBe("No indicada");
  });

  it("usa la misma redacción en los faltantes del resumen", () => {
    const field = {
      id: "MISSING-C-warrantyMonths",
      quoteId: "C",
      field: "warrantyMonths",
      label: "Garantía",
      reason: "No se indicó garantía.",
      rawSnippet: "garantía no indicada",
      severity: "INCOMPLETE",
    } satisfies MissingField;

    expect(missingFieldPhrase(field)).toBe("garantía no indicada");
  });
});
