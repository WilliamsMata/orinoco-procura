"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  Copy,
  Download,
  FileJson,
  Info,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  formatDateForFilename,
  formatDateTimeUtc,
  formatMoney,
  formatNumber,
  formatPower,
} from "@/lib/procurement/format";
import {
  missingFieldPhrase,
  warrantyCaveat,
  warrantyShortLabel,
} from "@/lib/procurement/labels";
import type {
  AnalysisResult,
  EvaluatedQuote,
  MissingField,
} from "@/lib/procurement/schemas";
import { QuoteStatusBadge } from "./status-badge";

interface ExecutiveSummaryProps {
  analysis: AnalysisResult;
  aiConfigured: boolean;
  stale: boolean;
  onOpenDrafts: () => void;
  onOpenComparison: () => void;
  onOpenAudit: () => void;
}

type CopyState = "idle" | "copied" | "error";

const LEDGER_GRID =
  "sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(0,1.5fr)]";

function downloadFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function missingFor(
  quoteId: string,
  missingFields: MissingField[],
): MissingField[] {
  return missingFields.filter((field) => field.quoteId === quoteId);
}

function quoteReason(
  quote: EvaluatedQuote,
  missingFields: MissingField[],
): string {
  const missing = missingFor(quote.id, missingFields);
  const warranty = warrantyCaveat(quote);
  const warrantySuffix = warranty ? ` · ${warranty}` : "";

  switch (quote.status) {
    case "COMPARABLE_BEST":
      return "Cumple la potencia mínima y tiene datos completos; lidera el ranking por precio, entrega y garantía.";
    case "DUPLICATE":
      return `Duplicada de ${quote.duplicateOf ?? "otra cotización"}; fuera del ranking.`;
    case "NOT_COMPARABLE_POWER_UNIT":
      return `${formatPower(
        quote.powerValue.value,
        quote.powerUnit.value,
        quote.powerRegime.value,
      )} no se convierte a kW COP${warrantySuffix}.`;
    case "NOT_COMPARABLE_POWER_REGIME":
      return `${formatPower(
        quote.powerValue.value,
        quote.powerUnit.value,
        quote.powerRegime.value,
      )} no es equivalente a potencia continua COP${warrantySuffix}.`;
    case "NOT_COMPARABLE_MISSING_POWER":
      return `Potencia no declarada; no comparable${warrantySuffix}.`;
    case "NOT_COMPARABLE_MISSING_PRICE":
      return `Precio o moneda no verificables; no comparable${warrantySuffix}.`;
    case "BELOW_MIN_POWER":
      return `Bajo el mínimo de potencia solicitado${warrantySuffix}.`;
    case "COMPARABLE_INCOMPLETE": {
      const phrases = missing.map(missingFieldPhrase);
      return `Potencia verificada; ${
        phrases.length > 0 ? phrases.join(" · ") : "faltan datos"
      }.`;
    }
    case "COMPARABLE_ALTERNATIVE":
      return "Comparable y completa; no lidera el ranking por precio, entrega o garantía.";
    default:
      return "Revisar precio o potencia.";
  }
}

function countLabel(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function draftTargetLabel(analysis: AnalysisResult): string {
  const ids = analysis.drafts.map((draft) => draft.quoteId);
  if (ids.length === 0) {
    return "";
  }
  if (ids.length === 1) {
    return `la cotización ${ids[0]}`;
  }
  return `las cotizaciones ${ids.slice(0, -1).join(", ")} y ${
    ids[ids.length - 1]
  }`;
}

function MobileLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mr-1 font-mono text-[11px] tracking-wide text-muted-foreground uppercase sm:hidden">
      {children}
    </span>
  );
}

function Metric({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={
          emphasis
            ? "font-mono text-xl font-semibold tabular-nums sm:text-2xl"
            : "font-mono text-sm tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function LedgerRow({
  quote,
  analysis,
}: {
  quote: EvaluatedQuote;
  analysis: AnalysisResult;
}) {
  const warranty =
    quote.warrantyMonths.value !== null
      ? warrantyShortLabel(quote)
      : warrantyCaveat(quote) === "sin garantía"
        ? "Sin garantía"
        : "Garantía no indicada";
  const warrantyIsMissing = quote.warrantyMonths.value === null;
  const power =
    quote.powerValue.value === null
      ? "No declarada"
      : formatPower(
          quote.powerValue.value,
          quote.powerUnit.value,
          quote.powerRegime.value,
        );
  const rowTone =
    quote.status === "COMPARABLE_BEST"
      ? "bg-success/5"
      : quote.status === "DUPLICATE"
        ? "bg-destructive/[0.03]"
        : undefined;

  return (
    <li
      className={`grid gap-x-3 gap-y-1.5 px-3 py-3 transition-colors hover:bg-muted/30 ${LEDGER_GRID} sm:items-start ${
        rowTone ?? ""
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-sm font-semibold">{quote.id}</span>
          {quote.rank ? (
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              #{quote.rank}
            </span>
          ) : null}
        </div>
        <div className="text-[11px] leading-snug text-muted-foreground">
          {quote.supplierName}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <MobileLabel>Estado</MobileLabel>
        <QuoteStatusBadge status={quote.status} />
      </div>

      <div className="font-mono text-xs tabular-nums">
        <MobileLabel>Potencia</MobileLabel>
        {power}
      </div>

      <div className="font-mono text-xs tabular-nums">
        <MobileLabel>Precio USD</MobileLabel>
        <div>{formatMoney(quote.priceUsd, "USD")}</div>
        {quote.currency.value === "EUR" &&
        quote.priceOriginal.value !== null ? (
          <div className="text-[11px] text-muted-foreground">
            {formatMoney(quote.priceOriginal.value, "EUR")}
          </div>
        ) : null}
      </div>

      <div className="font-mono text-xs tabular-nums">
        <MobileLabel>Entrega / garantía</MobileLabel>
        <div>
          {quote.deliveryDays.value === null
            ? "Plazo no indicado"
            : `${formatNumber(quote.deliveryDays.value)} días`}
        </div>
        <div
          className={
            warrantyIsMissing
              ? "text-[11px] text-warning-foreground"
              : "text-[11px] text-muted-foreground"
          }
        >
          {warranty}
        </div>
      </div>

      <div className="text-xs leading-snug text-muted-foreground">
        <MobileLabel>Por qué</MobileLabel>
        {quoteReason(quote, analysis.missingFields)}
      </div>
    </li>
  );
}

export function ExecutiveSummary({
  analysis,
  aiConfigured,
  stale,
  onOpenDrafts,
  onOpenComparison,
  onOpenAudit,
}: ExecutiveSummaryProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const winner = analysis.quotes.find(
    (quote) => quote.status === "COMPARABLE_BEST",
  );
  const completeComparable = analysis.quotes.filter(
    (quote) => quote.isComparable && quote.isComplete,
  );
  const incompleteComparable = analysis.quotes.filter(
    (quote) => quote.isComparable && !quote.isComplete,
  );
  const outsideRanking =
    analysis.quotes.length - analysis.comparison.counts.comparableCount;
  const draftCount = analysis.drafts.length;
  const filenameDate = formatDateForFilename(analysis.generatedAt);
  const usedAi = analysis.executionMeta.modeExecuted === "ai_assisted";
  const draftNoun =
    draftCount === 1 ? "borrador editable" : "borradores editables";
  const draftVerb = draftCount === 1 ? "Requiere" : "Requieren";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(analysis.reportMarkdown);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="summary-heading"
            tabIndex={-1}
            className="font-mono text-sm font-semibold tracking-widest uppercase outline-none"
          >
            Resumen de decisión
          </h2>
          <p className="mt-0.5 font-mono text-[11px] leading-relaxed text-muted-foreground tabular-nums">
            Calculado {formatDateTimeUtc(analysis.generatedAt)} ·{" "}
            {usedAi
              ? `Con IA · costo estimado USD ${formatNumber(
                  analysis.executionMeta.estimatedCostUsd,
                  6,
                )}`
              : "Sin IA"}{" "}
            · Datos en memoria
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-8"
            onClick={handleCopy}
            disabled={stale}
            title={
              stale
                ? "Vuelve a analizar para exportar resultados actualizados."
                : undefined
            }
          >
            <Copy />
            {copyState === "copied" ? "Copiado" : "Copiar Markdown"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-8"
            onClick={() =>
              downloadFile(
                `orinoco-procura-reporte-${filenameDate}.md`,
                analysis.reportMarkdown,
                "text/markdown;charset=utf-8",
              )
            }
            disabled={stale}
            title={
              stale
                ? "Vuelve a analizar para exportar resultados actualizados."
                : undefined
            }
          >
            <Download />
            Descargar .md
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-8"
            onClick={() =>
              downloadFile(
                `orinoco-procura-reporte-${filenameDate}.json`,
                JSON.stringify(analysis, null, 2),
                "application/json;charset=utf-8",
              )
            }
            disabled={stale}
            title={
              stale
                ? "Vuelve a analizar para exportar resultados actualizados."
                : undefined
            }
          >
            <FileJson />
            Descargar .json
          </Button>
        </div>
      </div>

      <Card
        className={
          winner
            ? "border-success/40 bg-success/5 shadow-none"
            : "border-warning/50 bg-warning/10 shadow-none"
        }
      >
        <CardContent className="space-y-3 p-3.5">
          <div className="flex gap-3">
            <ShieldCheck
              className={
                winner
                  ? "mt-0.5 size-5 shrink-0 text-success"
                  : "mt-0.5 size-5 shrink-0 text-warning"
              }
            />
            <div className="min-w-0 space-y-1">
              <p className="text-[15px] font-semibold leading-snug">
                {winner
                  ? `La mejor opción comparable hasta el momento es la cotización ${winner.id} de ${winner.supplierName}`
                  : "Todavía no hay una cotización comparable y completa"}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {winner
                  ? "Cumple la potencia mínima y tiene datos completos; lidera el ranking por precio, entrega y garantía."
                  : "Ninguna oferta supera todas las reglas. Revisa las exclusiones y solicita aclaración antes de adjudicar."}
              </p>
            </div>
          </div>

          {winner ? (
            <dl className="grid grid-cols-2 gap-3 border-t border-success/20 pt-3 sm:grid-cols-[1.35fr_1fr_1fr_1fr]">
              <Metric
                label="Precio normalizado"
                value={formatMoney(winner.priceUsd, "USD")}
                emphasis
              />
              <Metric
                label="Potencia"
                value={formatPower(
                  winner.powerValue.value,
                  winner.powerUnit.value,
                  winner.powerRegime.value,
                )}
              />
              <Metric
                label="Entrega"
                value={`${formatNumber(winner.deliveryDays.value)} días`}
              />
              <Metric
                label="Garantía"
                value={warrantyShortLabel(winner)}
              />
            </dl>
          ) : null}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="gap-1 pb-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="font-mono text-xs tracking-widest uppercase">
                Registro de decisión
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {countLabel(analysis.quotes.length, "cotización", "cotizaciones")}{" "}
                · {countLabel(completeComparable.length, "completa", "completas")}{" "}
                ·{" "}
                {countLabel(
                  incompleteComparable.length,
                  "incompleta",
                  "incompletas",
                )}{" "}
                ·{" "}
                {countLabel(
                  outsideRanking,
                  "fuera del ranking",
                  "fuera del ranking",
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 sm:h-8"
              onClick={onOpenComparison}
            >
              Ver comparativa
              <ArrowRight />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-0">
          <div
            className={`hidden border-y border-border bg-muted/30 px-3 py-1.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase sm:grid ${LEDGER_GRID}`}
          >
            <span>Cotización</span>
            <span>Estado</span>
            <span>Potencia</span>
            <span>Precio USD</span>
            <span>Entrega / garantía</span>
            <span>Por qué</span>
          </div>
          <ul className="divide-y divide-border">
            {analysis.quotes.map((quote) => (
              <LedgerRow
                key={quote.id}
                quote={quote}
                analysis={analysis}
              />
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-[11px] tracking-widest text-primary uppercase">
              Siguiente paso
            </p>
            <p className="text-sm font-medium">
              {draftCount > 0
                ? `Solicitar aclaración a ${draftTargetLabel(analysis)}`
                : "No hay aclaraciones pendientes"}
            </p>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
              {draftCount > 0
                ? `${draftCount} ${draftNoun}. ${draftVerb} revisión humana antes de enviar; no se envían automáticamente.`
                : "La comparación no dejó datos faltantes. Revisa la bitácora para el registro reproducible."}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 bg-background sm:h-8"
            onClick={draftCount > 0 ? onOpenDrafts : onOpenAudit}
          >
            <Mail />
            {draftCount > 0 ? "Revisar borradores" : "Ver bitácora"}
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
          <button
            type="button"
            onClick={onOpenComparison}
            className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-0"
          >
            Ver comparativa y evidencia
          </button>
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-0"
          >
            Abrir bitácora
          </button>
        </div>
      </div>

      {analysis.executionMeta.fallbackReason ? (
        <div className="space-y-1 text-xs text-warning-foreground">
          <p className="flex items-start gap-1.5">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              {aiConfigured
                ? "La IA no pudo usarse en este análisis. El análisis se completó sin IA."
                : "La IA no está configurada en este entorno. El análisis se completó sin IA."}
            </span>
          </p>
          <details className="pl-5 text-muted-foreground">
            <summary className="cursor-pointer">Ver detalle</summary>
            <p className="mt-1">{analysis.executionMeta.fallbackReason}</p>
          </details>
        </div>
      ) : null}

      {copyState === "error" ? (
        <p className="text-[11px] text-destructive">
          No se pudo copiar. Usa la descarga Markdown.
        </p>
      ) : null}
    </div>
  );
}
