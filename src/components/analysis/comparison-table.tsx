"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatMoney,
  formatNumber,
  formatPower,
} from "@/lib/procurement/format";
import {
  EVIDENCE_FIELD_LABELS,
  MISSING_FIELD_SHORT_LABELS,
  warrantyShortLabel,
  warrantyState,
} from "@/lib/procurement/labels";
import type {
  AnalysisResult,
  EvaluatedQuote,
} from "@/lib/procurement/schemas";
import { QuoteStatusBadge } from "./status-badge";

interface ComparisonTableProps {
  analysis: AnalysisResult;
}

const EVIDENCE_KEYS = [
  "powerValue",
  "priceOriginal",
  "deliveryDays",
  "warrantyMonths",
  "copyOf",
] as const;

function WarrantyCell({ quote }: { quote: EvaluatedQuote }) {
  const missing = warrantyState(quote) !== "indicated";
  return (
    <span className={missing ? "text-warning-foreground" : undefined}>
      {warrantyShortLabel(quote)}
    </span>
  );
}

function PriceCell({ quote }: { quote: EvaluatedQuote }) {
  return (
    <div className="space-y-0.5 font-mono text-xs tabular-nums">
      <div>
        {formatMoney(quote.priceOriginal.value, quote.currency.value)}
      </div>
      {quote.currency.value === "EUR" && quote.priceUsd !== null ? (
        <div className="text-[11px] text-muted-foreground">
          → {formatMoney(quote.priceUsd, "USD")}
        </div>
      ) : null}
    </div>
  );
}

export function ComparisonTable({ analysis }: ComparisonTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2">
        <h2 className="font-mono text-xs tracking-widest uppercase">
          Comparación
        </h2>
        <CardDescription className="text-xs">
          Solo kW COP verificados. Sin equivalencias asumidas.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="pl-4 font-mono text-[11px] tracking-wider uppercase">
                Cotización
              </TableHead>
              <TableHead className="font-mono text-[11px] tracking-wider uppercase">
                Estado
              </TableHead>
              <TableHead className="font-mono text-[11px] tracking-wider uppercase">
                Potencia
              </TableHead>
              <TableHead className="font-mono text-[11px] tracking-wider uppercase">
                Precio
              </TableHead>
              <TableHead className="font-mono text-[11px] tracking-wider uppercase">
                Entrega / Garantía
              </TableHead>
              <TableHead className="font-mono text-[11px] tracking-wider uppercase">
                Faltantes
              </TableHead>
              <TableHead className="pr-4 font-mono text-[11px] tracking-wider uppercase">
                Evidencia
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {analysis.quotes.map((quote) => {
              const isExpanded = expandedId === quote.id;
              const quoteMissing = analysis.missingFields.filter(
                (field) => field.quoteId === quote.id,
              );
              const evidenceId = `evidence-${quote.id}`;
              const snippets = quote.sourceEvidence.filter(
                (evidence) =>
                  (EVIDENCE_KEYS as readonly string[]).includes(
                    evidence.field,
                  ),
              );

              return (
                <Fragment key={quote.id}>
                  <TableRow
                    className={isExpanded ? "bg-muted/30" : undefined}
                  >
                    <TableCell className="pl-4 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold">
                          {quote.id}
                        </span>
                        {quote.rank ? (
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            #{quote.rank}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {quote.supplierName}
                      </div>
                    </TableCell>

                    <TableCell className="align-top">
                      <QuoteStatusBadge status={quote.status} />
                    </TableCell>

                    <TableCell className="align-top font-mono text-xs tabular-nums">
                      {quote.powerValue.value === null
                        ? "—"
                        : formatPower(
                            quote.powerValue.value,
                            quote.powerUnit.value,
                            quote.powerRegime.value,
                          )}
                    </TableCell>

                    <TableCell className="align-top">
                      <PriceCell quote={quote} />
                    </TableCell>

                    <TableCell className="align-top font-mono text-xs tabular-nums">
                      <div>
                        {quote.deliveryDays.value === null
                          ? "—"
                          : `${formatNumber(quote.deliveryDays.value)} días`}
                      </div>
                      <div className="text-[11px]">
                        <WarrantyCell quote={quote} />
                      </div>
                    </TableCell>

                    <TableCell className="align-top">
                      {quoteMissing.length > 0 ? (
                        <div className="flex flex-col items-start gap-1">
                          {quoteMissing.map((field) => (
                            <Badge
                              key={field.id}
                              variant="outline"
                              title={field.reason}
                              className={
                                field.severity === "BLOCKING"
                                  ? "h-6 overflow-visible py-0 leading-none whitespace-nowrap border-destructive/30 bg-destructive/5 px-2 text-[11px] text-destructive"
                                  : "h-6 overflow-visible py-0 leading-none whitespace-nowrap border-warning/40 bg-warning/5 px-2 text-[11px] text-warning-foreground"
                              }
                            >
                              {MISSING_FIELD_SHORT_LABELS[field.field]}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>

                    <TableCell className="pr-4 align-top">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-11 sm:h-8"
                        aria-expanded={isExpanded}
                        aria-controls={evidenceId}
                        onClick={() =>
                          setExpandedId(isExpanded ? null : quote.id)
                        }
                      >
                        {isExpanded ? <ChevronUp /> : <ChevronDown />}
                        Ver fuente
                      </Button>
                    </TableCell>
                  </TableRow>

                  {isExpanded ? (
                    <TableRow id={evidenceId} className="bg-muted/20">
                      <TableCell
                        colSpan={7}
                        className="px-4 py-2 whitespace-normal"
                      >
                        <div className="space-y-2">
                          <pre className="max-h-32 overflow-auto rounded-md border border-border bg-background p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {quote.rawText}
                          </pre>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                            {snippets.map((evidence, index) => (
                              <span
                                key={`${quote.id}-${evidence.field}-${index}`}
                              >
                                <span className="text-muted-foreground">
                                  {EVIDENCE_FIELD_LABELS[evidence.field] ??
                                    evidence.field}
                                  :
                                </span>{" "}
                                <span className="font-mono">
                                  “{evidence.rawSnippet}”
                                </span>
                                {evidence.inheritedFrom ? (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    · {evidence.sourceId}
                                  </span>
                                ) : null}
                              </span>
                            ))}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
