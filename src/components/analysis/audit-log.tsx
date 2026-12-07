import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { AUDIT_STEP_LABELS } from "@/lib/procurement/labels";
import type { AnalysisResult, AuditStep } from "@/lib/procurement/schemas";

interface AuditLogProps {
  analysis: AnalysisResult;
}

function stepClass(step: AuditStep): string {
  switch (step) {
    case "EXTRACTION":
      return "border-primary/30 bg-primary/5 text-primary";
    case "DEDUPLICATION":
      return "border-destructive/30 bg-destructive/5 text-destructive";
    case "VALIDATION":
    case "POWER_RULE":
      return "border-warning/40 bg-warning/10 text-warning-foreground";
    case "CURRENCY_CONVERSION":
      return "border-border bg-muted text-foreground";
    case "RECOMMENDATION":
      return "border-success/40 bg-success/10 text-success";
    default:
      return "border-border text-muted-foreground";
  }
}

function shortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toISOString().slice(11, 19);
}

function displayResult(
  entry: AnalysisResult["auditLog"][number],
  analysis: AnalysisResult,
): string {
  if (entry.step === "DEDUPLICATION") {
    const duplicate = analysis.duplicates.find(
      (item) => item.quoteId === entry.quoteId,
    );
    if (duplicate) {
      return `${entry.quoteId}: duplicada de ${duplicate.duplicateOf}.`;
    }
  }
  return entry.result.replace(/\s*\((BLOCKING|INCOMPLETE)\)\.?$/, ".");
}

export function AuditLog({ analysis }: AuditLogProps) {
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2">
        <h2 className="font-mono text-xs tracking-widest uppercase">
          Bitácora
        </h2>
        <CardDescription className="text-xs">
          Registro reproducible de decisiones.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2">
          {analysis.auditLog.map((entry) => (
            <li
              key={entry.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 border-b border-border/60 pb-2 last:border-0 last:pb-0"
            >
              <div>
                <Badge
                  variant="outline"
                  className={`h-6 overflow-visible py-0 leading-none whitespace-nowrap px-1.5 font-mono text-[11px] ${stepClass(entry.step)}`}
                >
                  {AUDIT_STEP_LABELS[entry.step]}
                </Badge>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
                    {entry.quoteId === "GLOBAL"
                      ? "Sistema"
                      : `Cotización ${entry.quoteId}`}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
                    {shortTime(entry.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] leading-snug">
                  {displayResult(entry, analysis)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
