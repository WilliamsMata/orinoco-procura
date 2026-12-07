import {
  formatDateTimeUtc,
  formatMoney,
  formatNumber,
  formatPower,
} from "./format";
import { quoteStatusLabel } from "./labels";
import type { AnalysisResult } from "./schemas";

type ReportInput = Omit<AnalysisResult, "reportMarkdown">;

function md(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
}

function modeLabel(mode: "deterministic" | "ai_assisted"): string {
  return mode === "ai_assisted"
    ? "Con IA"
    : "Sin IA (análisis local)";
}

function quotePower(quote: ReportInput["quotes"][number]): string {
  return formatPower(
    quote.powerValue.value,
    quote.powerUnit.value,
    quote.powerRegime.value,
  );
}

function missingLabels(
  quoteId: string,
  result: ReportInput,
): string {
  const labels = result.missingFields
    .filter((field) => field.quoteId === quoteId)
    .map((field) => field.label);
  return labels.length > 0 ? labels.join(", ") : "—";
}

export function renderReportMarkdown(result: ReportInput): string {
  const aiUsage =
    result.executionMeta.modeExecuted === "ai_assisted"
      ? `${formatNumber(result.executionMeta.tokens.total)} tokens (entrada ${formatNumber(result.executionMeta.tokens.input)}, salida ${formatNumber(result.executionMeta.tokens.output)})`
      : "No se usó IA";
  const lines: string[] = [
    "# Orinoco Procura AI — Reporte de Evaluación Técnica de Cotizaciones",
    "",
    `**Generado:** ${formatDateTimeUtc(result.generatedAt)}  `,
    `**Solicitud mínima:** ${formatNumber(result.request.minKwCop)} kW COP  `,
    `**Tipo de cambio:** 1 EUR = ${formatNumber(result.request.eurToUsdRate, 4)} USD  `,
    `**Método solicitado:** ${modeLabel(result.executionMeta.modeRequested)}  `,
    `**Método usado:** ${modeLabel(result.executionMeta.modeExecuted)}  `,
    `**Uso de IA:** ${aiUsage}  `,
    `**Costo estimado de IA:** USD ${formatNumber(result.executionMeta.estimatedCostUsd, 6)}  `,
    `**Proveedor de IA:** ${result.executionMeta.provider ?? "No aplica"}${result.executionMeta.model ? ` / ${result.executionMeta.model}` : ""}  `,
    `**Nivel de razonamiento:** ${result.executionMeta.thinkingLevel ?? "No aplica"}  `,
    "",
    "> **Sin envío automático:** este reporte no envía correos ni adjudica. Los borradores requieren revisión y envío manual.",
    "",
    "## Resumen ejecutivo",
    "",
    `**${result.comparison.recommendation.headline}**`,
    "",
    result.comparison.recommendation.detail,
    "",
  ];

  if (result.executionMeta.fallbackReason) {
    lines.push(
      `> **La IA no se pudo usar.** El análisis se completó sin IA. Detalle: ${result.executionMeta.fallbackReason}`,
      "",
    );
  }

  if (result.warnings.length > 0) {
    lines.push(
      "### Advertencias de análisis",
      "",
      ...result.warnings.map((warning) => `- ${warning}`),
      "",
    );
  }

  lines.push(
    "## Comparación de cotizaciones",
    "",
    "| Cotización | Proveedor | Estado | Potencia original | Precio original | Precio USD | Entrega | Garantía | Faltantes |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  );

  for (const quote of result.quotes) {
    const status = quoteStatusLabel(
      quote.status,
      quote.powerUnit.value,
      quote.powerRegime.value,
    );
    const price = formatMoney(
      quote.priceOriginal.value,
      quote.currency.value,
    );
    const priceUsd = formatMoney(quote.priceUsd, "USD");
    const delivery =
      quote.deliveryDays.value === null
        ? "—"
        : `${formatNumber(quote.deliveryDays.value)} días`;
    const warranty =
      quote.warrantyMonths.value !== null
        ? `${formatNumber(quote.warrantyMonths.value)} meses`
        : quote.warrantyMonths.rawSnippet
          ? "No indicada"
          : "Faltante";

    lines.push(
      `| ${md(quote.id)} | ${md(quote.supplierName)} | ${md(status)} | ${md(quotePower(quote))} | ${md(price)} | ${md(priceUsd)} | ${md(delivery)} | ${md(warranty)} | ${md(missingLabels(quote.id, result))} |`,
    );
  }

  lines.push(
    "",
    `**Orden recomendado:** ${result.comparison.ranking.length > 0 ? result.comparison.ranking.join(" > ") : "Sin cotizaciones comparables"}.  `,
    `**Ganador recomendado:** ${result.comparison.winnerId ? `Cotización ${result.comparison.winnerId}` : "Sin ganador comparable y completo"}.  `,
    "",
  );

  if (result.comparison.recommendation.caveats.length > 0) {
    lines.push(
      "### Observaciones",
      "",
      ...result.comparison.recommendation.caveats.map(
        (caveat) => `- ${caveat}`,
      ),
      "",
    );
  }

  if (result.duplicates.length > 0) {
    lines.push(
      "## Duplicados excluidos",
      "",
      ...result.duplicates.map(
        (duplicate) =>
          `- **${duplicate.quoteId}** → duplicado de **${duplicate.duplicateOf}** (${duplicate.rule}, huella ${duplicate.fingerprint}): ${duplicate.reason}`,
      ),
      "",
    );
  }

  if (result.missingFields.length > 0) {
    lines.push(
      "## Campos faltantes",
      "",
      "| Cotización | Campo | Severidad | Motivo | Evidencia |",
      "| --- | --- | --- | --- | --- |",
      ...result.missingFields.map(
        (field) =>
          `| ${md(field.quoteId)} | ${md(field.label)} | ${field.severity} | ${md(field.reason)} | ${md(field.rawSnippet ?? "—")} |`,
      ),
      "",
    );
  }

  lines.push(
    "## Bitácora de decisiones",
    "",
    ...result.auditLog.map(
      (entry) =>
        `- **${entry.id}** · ${formatDateTimeUtc(entry.timestamp)} · \`${entry.step}\` · cotización ${entry.quoteId} · \`${entry.ruleApplied}\`  \n  **Resultado:** ${entry.result}  \n  **Motivo:** ${entry.reason}`,
    ),
    "",
    "## Borradores a proveedores (sin enviar)",
    "",
  );

  if (result.drafts.length === 0) {
    lines.push("No se generaron borradores para este análisis.", "");
  } else {
    for (const draft of result.drafts) {
      lines.push(
        `### ${draft.id} — ${draft.supplierName}`,
        "",
        `**Estado:** ${draft.status} · **Revisión humana obligatoria:** Sí  `,
        `**Para:** ${draft.to}  `,
        `**Asunto:** ${draft.subject}  `,
        "",
        "```text",
        draft.body,
        "```",
        "",
      );
    }
  }

  lines.push(
    "---",
    "",
    "**Reglas de seguridad:** los cálculos, la deduplicación, la conversión EUR→USD y la comparación se realizan localmente con reglas fijas. La IA, si se usa, solo puede completar extracción con evidencia literal o refinar redacción; nunca decide equivalencias ni adjudica. Ningún borrador se envía automáticamente.",
    "",
  );

  return lines.join("\n");
}
