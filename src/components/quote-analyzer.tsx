"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { AnalysisSkeleton } from "@/components/analysis/analysis-skeleton";
import { AuditLog } from "@/components/analysis/audit-log";
import { ComparisonTable } from "@/components/analysis/comparison-table";
import { DraftsPanel } from "@/components/analysis/drafts-panel";
import { ExecutiveSummary } from "@/components/analysis/executive-summary";
import {
  InputPanel,
  type FieldErrorKey,
  type FieldErrors,
} from "@/components/analysis/input-panel";
import { NoQuotesState } from "@/components/analysis/no-quotes-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ALTERNATIVE_CASE_TEXT,
  BASE_CASE_TEXT,
  getBaseCaseInput,
} from "@/lib/procurement/fixtures";
import { formatMoney } from "@/lib/procurement/format";
import {
  getConnectionModel,
  getModelsForConnection,
  type AiConnection,
  type ThinkingLevel,
} from "@/lib/ai/models";
import {
  AnalysisResultSchema,
  AnalyzeErrorSchema,
  type AnalysisResult,
  type AnalyzeMode,
  type AnalyzeRequest,
} from "@/lib/procurement/schemas";

interface QuoteAnalyzerProps {
  configuredConnections: AiConnection[];
  defaultConnection: AiConnection | null;
}

interface FormState {
  minKwCop: string;
  eurToUsdRate: string;
  rawQuotesText: string;
  mode: AnalyzeMode;
}

interface UndoSnapshot {
  form: FormState;
  analysis: AnalysisResult | null;
  submittedRequest: AnalyzeRequest | null;
  draftBodies: Record<string, string>;
}

interface UndoState {
  label: string;
  snapshot: UndoSnapshot;
}

const FIELD_IDS: Record<FieldErrorKey, string> = {
  minKwCop: "min-kw-cop",
  eurToUsdRate: "eur-usd-rate",
  rawQuotesText: "quotes-text",
};

const FIELD_ORDER: FieldErrorKey[] = [
  "minKwCop",
  "eurToUsdRate",
  "rawQuotesText",
];

function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function fieldError(field: FieldErrorKey, form: FormState): string | null {
  if (field === "minKwCop") {
    const value = parseDecimal(form.minKwCop);
    return value === null || value <= 0
      ? "Ingresa una potencia mayor que cero (kW COP)."
      : null;
  }
  if (field === "eurToUsdRate") {
    const value = parseDecimal(form.eurToUsdRate);
    return value === null || value <= 0
      ? "Ingresa un tipo de cambio mayor que cero."
      : null;
  }
  return form.rawQuotesText.trim()
    ? null
    : "Ingresa al menos una cotización para analizar.";
}

function apiErrorMessage(payload: unknown, fallback: string): string {
  const parsed = AnalyzeErrorSchema.safeParse(payload);
  if (parsed.success) {
    return parsed.data.error.message;
  }
  return fallback;
}

export function QuoteAnalyzer({
  configuredConnections,
  defaultConnection,
}: QuoteAnalyzerProps) {
  const initialConnection =
    defaultConnection ?? configuredConnections[0] ?? null;
  const initialModel = initialConnection
    ? getModelsForConnection(initialConnection)[0]
    : null;
  const aiConfigured = configuredConnections.length > 0;
  const [form, setForm] = useState<FormState>(() => {
    const base = getBaseCaseInput();
    return {
      minKwCop: String(base.minKwCop),
      eurToUsdRate: String(base.eurToUsdRate),
      rawQuotesText: base.rawQuotesText,
      mode: base.mode,
    };
  });
  const [connection, setConnection] = useState<AiConnection | null>(
    initialConnection,
  );
  const [modelId, setModelId] = useState(initialModel?.id ?? "");
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>(
    initialModel?.defaultThinkingLevel ?? "medium",
  );
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [submittedRequest, setSubmittedRequest] =
    useState<AnalyzeRequest | null>(null);
  const [activeTab, setActiveTab] = useState("resumen");
  const [announcement, setAnnouncement] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [draftBodies, setDraftBodies] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const showAiSkeleton = isLoading && form.mode === "ai_assisted";

  const handleConnectionChange = (nextConnection: AiConnection) => {
    const firstModel = getModelsForConnection(nextConnection)[0];
    setConnection(nextConnection);
    if (firstModel) {
      setModelId(firstModel.id);
      setThinkingLevel(firstModel.defaultThinkingLevel);
    }
  };

  const handleModelChange = (nextModelId: string) => {
    if (!connection) {
      return;
    }
    const model = getConnectionModel(connection, nextModelId);
    if (!model) {
      return;
    }
    setModelId(model.id);
    setThinkingLevel((current) =>
      model.thinkingLevels.includes(current)
        ? current
        : model.defaultThinkingLevel,
    );
  };

  useEffect(() => {
    if (!analysis) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let timer: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById("summary-heading")
        ?.focus({ preventScroll: true });

      if (!window.matchMedia("(max-width: 1279px)").matches) {
        return;
      }

      timer = window.setTimeout(() => {
        const target = resultsRef.current;
        if (!target) {
          return;
        }
        const top =
          target.getBoundingClientRect().top + window.scrollY - 16;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: reducedMotion ? "auto" : "smooth",
        });
      }, 220);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [analysis]);

  useEffect(() => {
    if (!showAiSkeleton) {
      return;
    }

    if (!window.matchMedia("(max-width: 1279px)").matches) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = window.setTimeout(() => {
      const target = resultsRef.current;
      if (!target) {
        return;
      }
      const top = target.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [showAiSkeleton]);

  const getAiSelection = () => {
    const selectedModel = connection
      ? getConnectionModel(connection, modelId)
      : null;
    if (form.mode !== "ai_assisted" || !connection || !selectedModel) {
      return {};
    }
    return {
      connection,
      modelId: selectedModel.id,
      thinkingLevel,
    };
  };

  const isStale = (() => {
    if (!analysis || !submittedRequest) {
      return false;
    }
    if (parseDecimal(form.minKwCop) !== submittedRequest.minKwCop) {
      return true;
    }
    if (parseDecimal(form.eurToUsdRate) !== submittedRequest.eurToUsdRate) {
      return true;
    }
    if (form.rawQuotesText.trim() !== submittedRequest.rawQuotesText.trim()) {
      return true;
    }
    if (form.mode !== submittedRequest.mode) {
      return true;
    }
    if (form.mode === "ai_assisted" && submittedRequest.connection) {
      if (connection !== submittedRequest.connection) {
        return true;
      }
      if (modelId !== submittedRequest.modelId) {
        return true;
      }
      if (thinkingLevel !== submittedRequest.thinkingLevel) {
        return true;
      }
    }
    return false;
  })();

  const runAnalysis = async (input: AnalyzeRequest) => {
    setIsLoading(true);
    setError(null);
    setAnnouncement(
      input.mode === "ai_assisted"
        ? "Analizando cotizaciones con IA…"
        : "Analizando cotizaciones…",
    );

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const payload: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          apiErrorMessage(
            payload,
            `El servidor respondió con HTTP ${response.status}.`,
          ),
        );
      }

      const parsed = AnalysisResultSchema.safeParse(payload);
      if (!parsed.success) {
        throw new Error(
          "La respuesta del servidor no cumple el contrato de análisis esperado.",
        );
      }

      const winner = parsed.data.quotes.find(
        (quote) => quote.status === "COMPARABLE_BEST",
      );
      const summary =
        parsed.data.quotes.length === 0
          ? "No se detectaron cotizaciones en el texto."
          : winner
            ? `${parsed.data.quotes.length} cotizaciones evaluadas. Mejor opción: cotización ${winner.id}, ${formatMoney(
                winner.priceUsd,
                "USD",
              )}.`
            : `${parsed.data.quotes.length} cotizaciones evaluadas. Sin ganador comparable y completo.`;

      setAnalysis(parsed.data);
      setSubmittedRequest(input);
      setActiveTab("resumen");
      const previousDrafts = new Map(
        (analysis?.drafts ?? []).map((draft) => [draft.id, draft.body]),
      );
      setDraftBodies((current) => {
        const next: Record<string, string> = {};
        for (const draft of parsed.data.drafts) {
          const previousBody = previousDrafts.get(draft.id);
          const currentBody = current[draft.id];
          const edited =
            previousBody !== undefined &&
            currentBody !== undefined &&
            currentBody !== previousBody;
          next[draft.id] = edited ? currentBody : draft.body;
        }
        return next;
      });
      setAnnouncement(`Análisis completado. ${summary}`);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No fue posible completar el análisis.",
      );
      setAnnouncement("El análisis no se pudo completar.");
    } finally {
      setIsLoading(false);
    }
  };

  const clearFieldError = (field: FieldErrorKey) => {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const validateField = (field: FieldErrorKey, value?: string) => {
    const source: FormState =
      value === undefined ? form : { ...form, [field]: value };
    const message = fieldError(field, source);
    setFieldErrors((current) => {
      const next = { ...current };
      if (message) {
        next[field] = message;
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const handleAnalyze = () => {
    const nextErrors: FieldErrors = {};
    for (const field of FIELD_ORDER) {
      const message = fieldError(field, form);
      if (message) {
        nextErrors[field] = message;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError(null);
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) {
        document.getElementById(FIELD_IDS[first])?.focus();
      }
      return;
    }

    setFieldErrors({});

    const minKwCop = parseDecimal(form.minKwCop);
    const eurToUsdRate = parseDecimal(form.eurToUsdRate);
    if (minKwCop === null || eurToUsdRate === null) {
      return;
    }

    void runAnalysis({
      minKwCop,
      eurToUsdRate,
      rawQuotesText: form.rawQuotesText,
      mode: form.mode,
      ...getAiSelection(),
    });
  };

  const takeUndo = (label: string) => {
    setUndoState({
      label,
      snapshot: { form, analysis, submittedRequest, draftBodies },
    });
  };

  const handleRestore = () => {
    const base = getBaseCaseInput();
    const request: AnalyzeRequest = {
      ...base,
      rawQuotesText: BASE_CASE_TEXT,
      mode: form.mode,
      ...getAiSelection(),
    };

    takeUndo("Caso base restaurado.");
    setForm({
      minKwCop: String(request.minKwCop),
      eurToUsdRate: String(request.eurToUsdRate),
      rawQuotesText: request.rawQuotesText,
      mode: request.mode,
    });
    setFieldErrors({});
    setError(null);

    if (analysis) {
      void runAnalysis(request);
    } else {
      setAnnouncement("Caso base cargado. Pulsa Analizar para evaluarlo.");
    }
  };

  const handleAlternative = () => {
    const base = getBaseCaseInput();
    const alternative: AnalyzeRequest = {
      ...base,
      rawQuotesText: ALTERNATIVE_CASE_TEXT,
      mode: form.mode,
      ...getAiSelection(),
    };

    takeUndo("Caso de ejemplo cargado.");
    setForm({
      minKwCop: String(alternative.minKwCop),
      eurToUsdRate: String(alternative.eurToUsdRate),
      rawQuotesText: alternative.rawQuotesText,
      mode: alternative.mode,
    });
    setFieldErrors({});
    setError(null);
    void runAnalysis(alternative);
  };

  const handleUndo = () => {
    if (!undoState) {
      return;
    }
    setForm(undoState.snapshot.form);
    setAnalysis(undoState.snapshot.analysis);
    setSubmittedRequest(undoState.snapshot.submittedRequest);
    setDraftBodies(undoState.snapshot.draftBodies);
    setActiveTab("resumen");
    setFieldErrors({});
    setError(null);
    setUndoState(null);
    setAnnouncement("Cambio deshecho.");
  };

  const handleDraftBodyChange = (draftId: string, body: string) => {
    setDraftBodies((current) => ({ ...current, [draftId]: body }));
  };

  const handleDraftReset = (draftId: string) => {
    const draft = analysis?.drafts.find((item) => item.id === draftId);
    if (!draft) {
      return;
    }
    setDraftBodies((current) => ({ ...current, [draftId]: draft.body }));
  };

  const showResultsArea = analysis !== null || showAiSkeleton;

  return (
    <main
      className={`mx-auto w-full overflow-x-hidden px-3 pt-3 pb-3 transition-[max-width] duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none sm:px-4 lg:px-6 lg:pt-4 ${
        showResultsArea ? "max-w-[1600px]" : "max-w-[500px]"
      }`}
    >
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div
          className={`w-full transition-[width] duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
            showResultsArea ? "xl:w-[370px] xl:shrink-0" : "xl:w-[452px]"
          }`}
        >
          <InputPanel
            minKwCop={form.minKwCop}
            eurToUsdRate={form.eurToUsdRate}
            rawQuotesText={form.rawQuotesText}
            mode={form.mode}
            aiConfigured={aiConfigured}
            configuredConnections={configuredConnections}
            connection={connection}
            modelId={modelId}
            thinkingLevel={thinkingLevel}
            isLoading={isLoading}
            stale={isStale}
            error={error}
            fieldErrors={fieldErrors}
            undoLabel={undoState?.label ?? null}
            onMinKwCopChange={(value) => {
              setForm((current) => ({ ...current, minKwCop: value }));
              clearFieldError("minKwCop");
            }}
            onEurToUsdRateChange={(value) => {
              setForm((current) => ({ ...current, eurToUsdRate: value }));
              clearFieldError("eurToUsdRate");
            }}
            onRawQuotesTextChange={(value) => {
              setForm((current) => ({ ...current, rawQuotesText: value }));
              clearFieldError("rawQuotesText");
            }}
            onModeChange={(mode) =>
              setForm((current) => ({ ...current, mode }))
            }
            onConnectionChange={handleConnectionChange}
            onModelIdChange={handleModelChange}
            onThinkingLevelChange={setThinkingLevel}
            onValidateField={validateField}
            onAnalyze={handleAnalyze}
            onRestore={handleRestore}
            onAlternative={handleAlternative}
            onUndo={handleUndo}
            onDismissUndo={() => setUndoState(null)}
          />
        </div>

        {showAiSkeleton ? (
          <section
            key="ai-loading"
            ref={resultsRef}
            aria-busy="true"
            aria-label="Generando resultados con IA"
            className="min-w-0 flex-1 animate-in fade-in slide-in-from-right-8 duration-700 motion-reduce:animate-none xl:min-h-0"
          >
            <AnalysisSkeleton />
          </section>
        ) : null}

        {!showAiSkeleton && analysis ? (
          <section
            key={analysis.generatedAt}
            ref={resultsRef}
            aria-busy={isLoading}
            aria-label="Resultados del análisis"
            className="min-w-0 flex-1 animate-in fade-in slide-in-from-right-8 duration-700 motion-reduce:animate-none xl:min-h-0"
          >
            {isStale ? (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/60 bg-warning/10 px-3 py-2"
              >
                <p className="flex items-start gap-2 text-xs leading-relaxed text-warning-foreground">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Resultados desactualizados: los datos de entrada cambiaron
                    después del análisis. La exportación está bloqueada hasta
                    volver a analizar.
                  </span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 bg-background sm:min-h-8"
                  onClick={handleAnalyze}
                  disabled={isLoading}
                >
                  <RefreshCw className={isLoading ? "animate-spin" : undefined} />
                  Volver a analizar
                </Button>
              </div>
            ) : null}

            {analysis.quotes.length === 0 ? (
              <NoQuotesState
                aiRequested={analysis.request.mode === "ai_assisted"}
                onUseExample={handleRestore}
              />
            ) : (
              <>
                {analysis.warnings.length > 0 ? (
                  <Alert className="mb-3 border-warning/50 bg-warning/10">
                    <TriangleAlert className="text-warning" />
                    <AlertTitle>Advertencias del parser</AlertTitle>
                    <AlertDescription className="text-xs">
                      <ul className="list-inside list-disc space-y-0.5">
                        {analysis.warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                ) : null}

                <Tabs
                  value={activeTab}
                  onValueChange={(value) => setActiveTab(String(value))}
                  className="gap-3"
                >
                  <TabsList
                    variant="line"
                    style={{ height: "auto" }}
                    className="h-auto w-full flex-wrap justify-start gap-0.5 border-b border-border pb-1.5"
                  >
                    <TabsTrigger
                      value="resumen"
                      className="h-auto min-h-11 flex-none px-2 text-[13px] sm:min-h-8"
                    >
                      Resumen
                    </TabsTrigger>
                    <TabsTrigger
                      value="comparativa"
                      className="h-auto min-h-11 flex-none px-2 text-[13px] sm:min-h-8"
                    >
                      Comparativa
                    </TabsTrigger>
                    <TabsTrigger
                      value="bitacora"
                      className="h-auto min-h-11 flex-none px-2 text-[13px] sm:min-h-8"
                    >
                      Bitácora
                    </TabsTrigger>
                    <TabsTrigger
                      value="borradores"
                      className="h-auto min-h-11 flex-none px-2 text-[13px] sm:min-h-8"
                    >
                      Borradores
                      {analysis.drafts.length > 0 ? (
                        <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-primary/10 px-1.5 font-mono text-[11px] leading-5 text-primary tabular-nums">
                          {analysis.drafts.length}
                        </span>
                      ) : null}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="resumen">
                    <ExecutiveSummary
                      analysis={analysis}
                      aiConfigured={aiConfigured}
                      stale={isStale}
                      onOpenDrafts={() => setActiveTab("borradores")}
                      onOpenComparison={() => setActiveTab("comparativa")}
                      onOpenAudit={() => setActiveTab("bitacora")}
                    />
                  </TabsContent>
                  <TabsContent value="comparativa">
                    <ComparisonTable analysis={analysis} />
                  </TabsContent>
                  <TabsContent value="bitacora">
                    <AuditLog analysis={analysis} />
                  </TabsContent>
                  <TabsContent value="borradores">
                    <DraftsPanel
                      drafts={analysis.drafts}
                      bodies={draftBodies}
                      onBodyChange={handleDraftBodyChange}
                      onResetDraft={handleDraftReset}
                    />
                  </TabsContent>
                </Tabs>
              </>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
