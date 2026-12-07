"use client";

import { useState } from "react";
import {
  ChevronDown,
  Cpu,
  FileText,
  Info,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_CONNECTION_LABELS,
  AI_MODEL_PROVIDERS,
  AI_PROVIDER_LABELS,
  THINKING_LEVEL_LABELS,
  getConnectionModel,
  getModelsForConnection,
  getModelsForConnectionAndProvider,
  type AiConnection,
  type AiModelProvider,
  type ThinkingLevel,
} from "@/lib/ai/models";
import {
  ALTERNATIVE_CASE_TEXT,
  BASE_CASE_TEXT,
} from "@/lib/procurement/fixtures";
import type { AnalyzeMode } from "@/lib/procurement/schemas";

export type FieldErrorKey = "minKwCop" | "eurToUsdRate" | "rawQuotesText";
export type FieldErrors = Partial<Record<FieldErrorKey, string>>;

interface InputPanelProps {
  minKwCop: string;
  eurToUsdRate: string;
  rawQuotesText: string;
  mode: AnalyzeMode;
  aiConfigured: boolean;
  configuredConnections: AiConnection[];
  connection: AiConnection | null;
  modelId: string;
  thinkingLevel: ThinkingLevel;
  isLoading: boolean;
  stale: boolean;
  error: string | null;
  fieldErrors: FieldErrors;
  undoLabel: string | null;
  onMinKwCopChange: (value: string) => void;
  onEurToUsdRateChange: (value: string) => void;
  onRawQuotesTextChange: (value: string) => void;
  onModeChange: (mode: AnalyzeMode) => void;
  onConnectionChange: (connection: AiConnection) => void;
  onModelIdChange: (modelId: string) => void;
  onThinkingLevelChange: (level: ThinkingLevel) => void;
  onValidateField: (field: FieldErrorKey, value?: string) => void;
  onAnalyze: () => void;
  onRestore: () => void;
  onAlternative: () => void;
  onUndo: () => void;
  onDismissUndo: () => void;
}

function normalizeQuotesText(text: string): string {
  return text.replace(/\r\n/g, "\n").trim();
}

function modeButtonClass(active: boolean): string {
  return `h-11 border text-[13px] sm:h-9 ${
    active
      ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
      : "border-transparent"
  }`;
}

export function InputPanel({
  minKwCop,
  eurToUsdRate,
  rawQuotesText,
  mode,
  aiConfigured,
  configuredConnections,
  connection,
  modelId,
  thinkingLevel,
  isLoading,
  stale,
  error,
  fieldErrors,
  undoLabel,
  onMinKwCopChange,
  onEurToUsdRateChange,
  onRawQuotesTextChange,
  onModeChange,
  onConnectionChange,
  onModelIdChange,
  onThinkingLevelChange,
  onValidateField,
  onAnalyze,
  onRestore,
  onAlternative,
  onUndo,
  onDismissUndo,
}: InputPanelProps) {
  const [pendingCase, setPendingCase] = useState<
    "restore" | "alternative" | null
  >(null);
  const selectedModel = connection
    ? (getConnectionModel(connection, modelId) ??
      getModelsForConnection(connection)[0])
    : null;
  const activeThinkingLevel = selectedModel
    ? selectedModel.thinkingLevels.includes(thinkingLevel)
      ? thinkingLevel
      : selectedModel.defaultThinkingLevel
    : thinkingLevel;
  const modelsForProvider =
    connection && selectedModel
      ? getModelsForConnectionAndProvider(
          connection,
          selectedModel.provider,
        )
      : [];
  const modelSummary =
    connection && selectedModel
      ? `${AI_CONNECTION_LABELS[connection]} · ${
          connection === "openrouter"
            ? `${AI_PROVIDER_LABELS[selectedModel.provider]} `
            : ""
        }${selectedModel.label} · ${THINKING_LEVEL_LABELS[activeThinkingLevel]}`
      : "Modelo automático";

  const minKwDescribedBy = fieldErrors.minKwCop
    ? "min-kw-cop-unit min-kw-cop-error"
    : "min-kw-cop-unit";
  const rateDescribedBy = fieldErrors.eurToUsdRate
    ? "eur-usd-rate-unit eur-usd-rate-error"
    : "eur-usd-rate-unit";
  const quotesDescribedBy = fieldErrors.rawQuotesText
    ? "quotes-text-hint quotes-text-error"
    : "quotes-text-hint";

  const handleProviderChange = (provider: AiModelProvider) => {
    if (!connection) {
      return;
    }
    const firstModel = getModelsForConnectionAndProvider(
      connection,
      provider,
    )[0];
    if (firstModel) {
      onModelIdChange(firstModel.id);
    }
  };

  const handleCaseClick = (kind: "restore" | "alternative") => {
    const target =
      kind === "restore" ? BASE_CASE_TEXT : ALTERNATIVE_CASE_TEXT;
    if (normalizeQuotesText(rawQuotesText) === normalizeQuotesText(target)) {
      if (kind === "restore") {
        onRestore();
      } else {
        onAlternative();
      }
      return;
    }
    setPendingCase(kind);
  };

  const confirmPendingCase = () => {
    const kind = pendingCase;
    setPendingCase(null);
    if (kind === "restore") {
      onRestore();
    } else if (kind === "alternative") {
      onAlternative();
    }
  };

  return (
    <Card className="border-border/80 shadow-none">
      <CardHeader className="pb-2">
        <h2 className="font-mono text-xs tracking-widest uppercase">
          Parámetros
        </h2>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label
              htmlFor="min-kw-cop"
              className="font-mono text-[11px] tracking-wider uppercase"
            >
              Potencia mínima
            </Label>
            <div className="relative">
              <Input
                id="min-kw-cop"
                type="number"
                min="1"
                step="1"
                inputMode="decimal"
                value={minKwCop}
                onChange={(event) => onMinKwCopChange(event.target.value)}
                onBlur={(event) => onValidateField("minKwCop", event.target.value)}
                aria-invalid={fieldErrors.minKwCop ? true : undefined}
                aria-describedby={minKwDescribedBy}
                className="h-11 pr-12 font-mono tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none sm:h-9"
              />
              <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center font-mono text-[11px] text-muted-foreground">
                kW COP
              </span>
              <span id="min-kw-cop-unit" className="sr-only">
                kilovatios de potencia continua COP
              </span>
            </div>
            {fieldErrors.minKwCop ? (
              <p
                id="min-kw-cop-error"
                className="text-[11px] leading-snug text-destructive"
              >
                {fieldErrors.minKwCop}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="eur-usd-rate"
              className="font-mono text-[11px] tracking-wider uppercase"
            >
              Tipo de cambio
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center font-mono text-[11px] text-muted-foreground">
                1 EUR =
              </span>
              <Input
                id="eur-usd-rate"
                type="number"
                min="0.0001"
                step="0.0001"
                inputMode="decimal"
                value={eurToUsdRate}
                onChange={(event) =>
                  onEurToUsdRateChange(event.target.value)
                }
                onBlur={(event) => onValidateField("eurToUsdRate", event.target.value)}
                aria-invalid={fieldErrors.eurToUsdRate ? true : undefined}
                aria-describedby={rateDescribedBy}
                className="h-11 pr-10 pl-16 font-mono tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none sm:h-9"
              />
              <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center font-mono text-[11px] text-muted-foreground">
                USD
              </span>
              <span id="eur-usd-rate-unit" className="sr-only">
                dólares estadounidenses por euro
              </span>
            </div>
            {fieldErrors.eurToUsdRate ? (
              <p
                id="eur-usd-rate-error"
                className="text-[11px] leading-snug text-destructive"
              >
                {fieldErrors.eurToUsdRate}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="font-mono text-[11px] tracking-wider uppercase">
            Cómo analizar
          </Label>
          <div
            role="group"
            aria-label="Cómo analizar las cotizaciones"
            className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1"
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={modeButtonClass(mode === "deterministic")}
              aria-pressed={mode === "deterministic"}
              onClick={() => onModeChange("deterministic")}
              disabled={isLoading}
            >
              <Cpu />
              Sin IA
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={modeButtonClass(mode === "ai_assisted")}
              aria-pressed={mode === "ai_assisted"}
              onClick={() => onModeChange("ai_assisted")}
              disabled={isLoading}
              title={
                aiConfigured
                  ? undefined
                  : "La IA no está configurada en este entorno"
              }
            >
              <Sparkles />
              Con IA
            </Button>
          </div>

          {!aiConfigured && mode === "ai_assisted" ? (
            <Alert className="border-warning/50 bg-warning/10">
              <Info className="text-warning" />
              <AlertTitle>La IA no está activada</AlertTitle>
              <AlertDescription className="space-y-2 text-xs">
                <p>
                  La IA no está activada en este entorno. Un administrador debe
                  revisar la configuración del servidor (proveedor y clave de
                  acceso). Puedes analizar sin IA: las reglas y los resultados
                  son los mismos.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-11 sm:h-8"
                  onClick={() => onModeChange("deterministic")}
                >
                  Cambiar a Sin IA
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <p className="text-xs leading-snug text-muted-foreground">
              {aiConfigured
                ? "La IA interpreta textos complejos; los cálculos y reglas no cambian."
                : "La IA no está configurada. El análisis sin IA está disponible."}
            </p>
          )}

          {mode === "ai_assisted" && aiConfigured ? (
            connection && selectedModel ? (
              <details className="group rounded-md border border-border/70 bg-muted/20 px-2 py-1.5">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs text-muted-foreground sm:min-h-0 [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <SlidersHorizontal className="size-3.5 shrink-0" />
                    <span className="truncate">{modelSummary}</span>
                  </span>
                  <ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-2 space-y-2 border-t border-border/60 pt-2">
                  {configuredConnections.length > 1 ? (
                    <label className="block space-y-1">
                      <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                        Conexión / clave
                      </span>
                      <select
                        aria-label="Conexión de IA"
                        value={connection}
                        onChange={(event) =>
                          onConnectionChange(
                            event.target.value as AiConnection,
                          )
                        }
                        disabled={isLoading}
                        className="h-11 w-full rounded-lg border border-input bg-background px-2 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 dark:bg-input/30"
                      >
                        {configuredConnections.map((item) => (
                          <option key={item} value={item}>
                            {AI_CONNECTION_LABELS[item]}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tracking-wider text-muted-foreground uppercase">
                        Conexión / clave
                      </span>
                      <span className="font-mono text-foreground">
                        {AI_CONNECTION_LABELS[connection]}
                      </span>
                    </div>
                  )}

                  <div
                    className={`grid gap-2 ${
                      connection === "openrouter"
                        ? "grid-cols-3"
                        : "grid-cols-2"
                    }`}
                  >
                    {connection === "openrouter" ? (
                      <label className="min-w-0 space-y-1">
                        <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                          Proveedor
                        </span>
                        <select
                          aria-label="Proveedor del modelo"
                          value={selectedModel.provider}
                          onChange={(event) =>
                            handleProviderChange(
                              event.target.value as AiModelProvider,
                            )
                          }
                          disabled={isLoading}
                          className="h-11 w-full rounded-lg border border-input bg-background px-2 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 dark:bg-input/30"
                        >
                          {AI_MODEL_PROVIDERS.map((provider) => (
                            <option key={provider} value={provider}>
                              {AI_PROVIDER_LABELS[provider]}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}

                    <label className="min-w-0 space-y-1">
                      <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                        Modelo
                      </span>
                      <select
                        aria-label="Modelo de IA"
                        value={selectedModel.id}
                        onChange={(event) =>
                          onModelIdChange(event.target.value)
                        }
                        disabled={isLoading}
                        className="h-11 w-full rounded-lg border border-input bg-background px-2 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 dark:bg-input/30"
                      >
                        {(connection === "openrouter"
                          ? modelsForProvider
                          : getModelsForConnection(connection)
                        ).map((model) => (
                          <option key={model.id} value={model.id}>
                            {model.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="min-w-0 space-y-1">
                      <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                        Nivel
                      </span>
                      <select
                        aria-label="Nivel de razonamiento"
                        value={activeThinkingLevel}
                        onChange={(event) =>
                          onThinkingLevelChange(
                            event.target.value as ThinkingLevel,
                          )
                        }
                        disabled={isLoading}
                        className="h-11 w-full rounded-lg border border-input bg-background px-2 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 dark:bg-input/30"
                      >
                        {selectedModel.thinkingLevels.map((level) => (
                          <option key={level} value={level}>
                            {THINKING_LEVEL_LABELS[level]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </details>
            ) : (
              <p className="text-xs leading-snug text-muted-foreground">
                No hay una conexión de IA seleccionada.
              </p>
            )
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="quotes-text"
            className="font-mono text-[11px] tracking-wider uppercase"
          >
            Cotizaciones · texto libre
          </Label>
          <Textarea
            id="quotes-text"
            value={rawQuotesText}
            onChange={(event) => onRawQuotesTextChange(event.target.value)}
            onBlur={(event) => onValidateField("rawQuotesText", event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                onAnalyze();
              }
            }}
            rows={14}
            spellCheck={false}
            aria-invalid={fieldErrors.rawQuotesText ? true : undefined}
            aria-describedby={quotesDescribedBy}
            className="min-h-[270px] resize-y font-mono text-base leading-relaxed sm:text-[13px]"
          />
          <span id="quotes-text-hint" className="sr-only">
            Acepta varias cotizaciones separadas por párrafos.
          </span>
          {fieldErrors.rawQuotesText ? (
            <p
              id="quotes-text-error"
              className="text-[11px] leading-snug text-destructive"
            >
              {fieldErrors.rawQuotesText}
            </p>
          ) : null}
          <div className="flex flex-nowrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 shrink-0 sm:h-8"
              onClick={() => handleCaseClick("restore")}
              disabled={isLoading}
              title="Restaurar el caso base"
            >
              <RotateCcw />
              Caso base
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 shrink-0 border border-dashed border-border sm:h-8"
              onClick={() => handleCaseClick("alternative")}
              disabled={isLoading}
              title="Cargar el caso de ejemplo"
            >
              <FileText />
              Cargar ejemplo
            </Button>
          </div>

          {pendingCase ? (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-warning/50 bg-warning/10 p-2.5"
            >
              <p className="text-xs leading-snug text-warning-foreground">
                Se reemplazarán las cotizaciones del editor con el{" "}
                {pendingCase === "restore" ? "caso base" : "caso de ejemplo"}.
                Podrás deshacer el cambio.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-11 sm:h-8"
                  onClick={confirmPendingCase}
                >
                  Reemplazar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-11 sm:h-8"
                  onClick={() => setPendingCase(null)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          ) : null}

          {undoLabel ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-2 text-xs">
              <span>{undoLabel}</span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-11 sm:h-8"
                  onClick={onUndo}
                  disabled={isLoading}
                >
                  <Undo2 />
                  Deshacer
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-11 sm:size-8"
                  onClick={onDismissUndo}
                  aria-label="Descartar aviso de deshacer"
                >
                  <X />
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <Alert variant="destructive" className="bg-destructive/5">
            <TriangleAlert />
            <AlertTitle>No se pudo completar el análisis</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-1.5">
          <Button
            type="button"
            size="lg"
            className="h-12 w-full font-mono text-[13px] tracking-wider uppercase sm:h-10"
            onClick={onAnalyze}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="animate-spin" />
            ) : stale ? (
              <RefreshCw />
            ) : (
              <Play />
            )}
            {isLoading ? "Analizando…" : stale ? "Actualizar análisis" : "Analizar Cotizaciones"}
          </Button>
          {stale ? (
            <p className="text-center font-mono text-[11px] text-warning-foreground">
              Los resultados visibles no coinciden con estos datos.
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
