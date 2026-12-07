import { LoaderCircle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const LEDGER_GRID =
  "sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(0,1.5fr)]";

const RESULT_TABS = [
  { key: "resumen", width: "w-16" },
  { key: "comparativa", width: "w-24" },
  { key: "bitacora", width: "w-16" },
  { key: "borradores", width: "w-28" },
];

const SKELETON_ROWS = ["alpha", "beta", "gamma"];

function MetricSkeleton({ emphasis = false }: { emphasis?: boolean }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className={emphasis ? "h-7 w-32" : "h-5 w-24"} />
    </div>
  );
}

function LedgerRowSkeleton() {
  return (
    <li className={`grid gap-x-3 gap-y-2 px-3 py-3 ${LEDGER_GRID}`}>
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </div>
    </li>
  );
}

export function AnalysisSkeleton() {
  return (
    <div className="space-y-3">
      <div
        className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2"
        aria-hidden="true"
      >
        {RESULT_TABS.map((tab) => (
          <Skeleton key={tab.key} className={`h-7 ${tab.width}`} />
        ))}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-mono text-sm font-semibold tracking-widest uppercase">
            Resumen de decisión
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
            <LoaderCircle
              className="size-3.5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Generando resultados con IA…
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" aria-hidden="true">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>

      <div className="space-y-3" aria-hidden="true">
        <Card className="gap-3 bg-success/5 py-3.5 shadow-none ring-success/30">
          <CardContent className="space-y-3 px-3.5">
            <div className="flex gap-3">
              <Skeleton className="mt-0.5 size-5 shrink-0 rounded-sm bg-success/20" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4 max-w-md" />
                <Skeleton className="h-3 w-1/2 max-w-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-success/20 pt-3 sm:grid-cols-[1.35fr_1fr_1fr_1fr]">
              <MetricSkeleton emphasis />
              <MetricSkeleton />
              <MetricSkeleton />
              <MetricSkeleton />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="gap-1 pb-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-8 w-32" />
            </div>
          </CardHeader>
          <CardContent className="px-0">
            <div
              className={`hidden border-y border-border bg-muted/30 px-3 py-1.5 sm:grid ${LEDGER_GRID}`}
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-12" />
            </div>
            <ul className="divide-y divide-border">
              {SKELETON_ROWS.map((row) => (
                <LedgerRowSkeleton key={row} />
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-56 max-w-full" />
              <Skeleton className="h-3 w-80 max-w-full" />
            </div>
            <Skeleton className="h-8 w-36" />
          </div>
          <div className="mt-3 flex flex-wrap gap-4">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      </div>
    </div>
  );
}
