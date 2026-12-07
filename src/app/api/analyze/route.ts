import { applyAiDraftRefinement, applyAiExtraction } from "@/lib/ai";
import {
  AnalyzeRequestSchema,
  type AnalysisResult,
  type AnalyzeRequest,
} from "@/lib/procurement/schemas";
import { createExecutionMeta } from "@/lib/procurement/meta";
import { parseQuotes } from "@/lib/procurement/parser";
import { evaluateProcurementAnalysis } from "@/lib/procurement/engine";
import { renderReportMarkdown } from "@/lib/procurement/report";

function errorResponse(
  code: string,
  message: string,
  status: number,
  issues?: Array<{ path: string; message: string }>,
): Response {
  return Response.json(
    {
      error: {
        code,
        message,
        ...(issues ? { issues } : {}),
      },
    },
    { status },
  );
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return errorResponse(
      "INVALID_JSON",
      "El cuerpo de la solicitud no es JSON válido.",
      400,
    );
  }

  const parsedRequest = AnalyzeRequestSchema.safeParse(payload);
  if (!parsedRequest.success) {
    return errorResponse(
      "INVALID_INPUT",
      "La solicitud no cumple el contrato esperado.",
      400,
      parsedRequest.error.issues.map((issue) => ({
        path: issue.path.map(String).join(".") || "body",
        message: issue.message,
      })),
    );
  }

  const input: AnalyzeRequest = parsedRequest.data;

  try {
    const parsedQuotes = parseQuotes(input.rawQuotesText);
    let quotes = parsedQuotes.quotes;
    let executionMeta = createExecutionMeta(input.mode);
    let extractionNotes: Record<string, string> = {};
    const hasQuotes = quotes.length > 0;

    if (input.mode === "ai_assisted" && hasQuotes) {
      const aiOptions = {
        connection: input.connection,
        modelId: input.modelId,
        thinkingLevel: input.thinkingLevel,
      };
      const aiExtraction = await applyAiExtraction(quotes, aiOptions);
      quotes = aiExtraction.quotes;
      executionMeta = aiExtraction.executionMeta;
      extractionNotes = aiExtraction.extractionNotes;
    } else if (input.mode === "ai_assisted") {
      executionMeta = createExecutionMeta(
        input.mode,
        "No se detectaron cotizaciones en el texto; no se llamó a la IA.",
      );
      executionMeta.notes.push(
        "No se consumieron tokens de IA porque el texto no contiene datos de cotización.",
      );
    }

    let result: AnalysisResult = evaluateProcurementAnalysis(input, quotes, {
      executionMeta,
      extractionNotes,
      warnings: parsedQuotes.warnings,
    });

    if (input.mode === "ai_assisted" && executionMeta.aiUsed) {
      const refinement = await applyAiDraftRefinement(
        result.drafts,
        executionMeta,
        {
          connection: input.connection,
          modelId: input.modelId,
          thinkingLevel: input.thinkingLevel,
        },
      );

      if (
        refinement.changed ||
        refinement.executionMeta !== executionMeta
      ) {
        result = {
          ...result,
          drafts: refinement.drafts,
          executionMeta: refinement.executionMeta,
        };
        result = {
          ...result,
          reportMarkdown: renderReportMarkdown(result),
        };
      }
    }

    return Response.json(result);
  } catch (error) {
    console.error(
      "[api/analyze] Error interno:",
      error instanceof Error ? error.message : "Error desconocido",
    );
    return errorResponse(
      "ANALYSIS_FAILED",
      "No fue posible completar el análisis. Revisa los datos e inténtalo de nuevo.",
      500,
    );
  }
}
