import { Suspense } from "react";
import { connection } from "next/server";
import { QuoteAnalyzer } from "@/components/quote-analyzer";
import {
  getConfiguredAiConnections,
  getDefaultAiConnection,
} from "@/lib/ai/provider";

async function EvaluationPage() {
  await connection();

  const configuredConnections = getConfiguredAiConnections();
  const defaultConnection = getDefaultAiConnection();

  return (
    <QuoteAnalyzer
      configuredConnections={configuredConnections}
      defaultConnection={defaultConnection}
    />
  );
}

function PageFallback() {
  return (
    <main className="mx-auto w-full max-w-[500px] px-3 pt-3 pb-3 sm:px-4 lg:px-6 lg:pt-4">
      <div className="h-[720px] animate-pulse rounded-xl border border-border bg-muted/30" />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<PageFallback />}>
      <EvaluationPage />
    </Suspense>
  );
}
