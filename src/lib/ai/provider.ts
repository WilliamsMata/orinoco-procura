import { roundCost } from "../procurement/meta";
import type {
  AiProviderName,
  TokenUsage,
} from "../procurement/schemas";
import {
  AI_CONNECTIONS,
  getConnectionModel,
  getModelsForConnection,
  type AiConnection,
  type ThinkingLevel,
} from "./models";

const MODEL_PRICING: Record<
  string,
  { inputPerMillion: number; outputPerMillion: number }
> = {
  "gpt-4o-mini": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  "gpt-4.1-mini": { inputPerMillion: 0.4, outputPerMillion: 1.6 },
  "gpt-6-luna": { inputPerMillion: 0.1, outputPerMillion: 0.5 },
  "gpt-6.1-terra": { inputPerMillion: 1, outputPerMillion: 5 },
  "gpt-6.2-sol": { inputPerMillion: 2, outputPerMillion: 10 },
  "openai/gpt-4o-mini": {
    inputPerMillion: 0.15,
    outputPerMillion: 0.6,
  },
  "~openai/gpt-luna-latest": {
    inputPerMillion: 0.1,
    outputPerMillion: 0.5,
  },
  "~openai/gpt-terra-latest": {
    inputPerMillion: 1,
    outputPerMillion: 5,
  },
  "~openai/gpt-sol-latest": {
    inputPerMillion: 2,
    outputPerMillion: 10,
  },
  "gemini-2.0-flash": { inputPerMillion: 0.1, outputPerMillion: 0.4 },
  "gemini-1.5-flash": { inputPerMillion: 0.075, outputPerMillion: 0.3 },
  "gemini-4-hydrogen": { inputPerMillion: 1.5, outputPerMillion: 7.5 },
  "gemini-4-neon": { inputPerMillion: 3, outputPerMillion: 15 },
  "~google/gemini-hydrogen-latest": {
    inputPerMillion: 1.5,
    outputPerMillion: 7.5,
  },
  "~google/gemini-neon-latest": {
    inputPerMillion: 3,
    outputPerMillion: 15,
  },
  "anthropic/claude-haiku-5.5": {
    inputPerMillion: 0.1,
    outputPerMillion: 0.5,
  },
  "anthropic/claude-sonnet-5.5": {
    inputPerMillion: 2,
    outputPerMillion: 10,
  },
  "anthropic/claude-opus-5.5": {
    inputPerMillion: 4,
    outputPerMillion: 20,
  },
  "deepseek/deepseek-v4.1-flash": {
    inputPerMillion: 0.05,
    outputPerMillion: 0.48,
  },
};

const DEFAULT_PRICING: Record<
  AiProviderName,
  { inputPerMillion: number; outputPerMillion: number }
> = {
  openai: { inputPerMillion: 0.5, outputPerMillion: 1.5 },
  gemini: { inputPerMillion: 1.5, outputPerMillion: 7.5 },
  openrouter: { inputPerMillion: 0.5, outputPerMillion: 1.5 },
};

export interface AiModelSelection {
  connection: AiConnection;
  modelId: string;
}

export interface ProviderConfig {
  provider: AiProviderName;
  apiKey: string;
  model: string;
}

export interface ProviderCallResult {
  provider: AiProviderName;
  model: string;
  text: string;
  tokens: TokenUsage;
  estimatedCostUsd: number;
  durationMs: number;
}

export class AiProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiProviderError";
  }
}

function apiKeyFor(connection: AiConnection): string | null {
  const key =
    connection === "openai"
      ? process.env.OPENAI_API_KEY
      : connection === "gemini"
        ? process.env.GEMINI_API_KEY
        : process.env.OPENROUTER_API_KEY;
  return key?.trim() || null;
}

function modelOverrideFor(connection: AiConnection): string | null {
  const value =
    connection === "openai"
      ? process.env.OPENAI_MODEL
      : connection === "gemini"
        ? process.env.GEMINI_MODEL
        : process.env.OPENROUTER_MODEL;
  return value?.trim() || null;
}

export function getConfiguredAiConnections(): AiConnection[] {
  return AI_CONNECTIONS.filter((connection) => apiKeyFor(connection) !== null);
}

export function getDefaultAiConnection(): AiConnection | null {
  const available = getConfiguredAiConnections();
  if (available.length === 0) {
    return null;
  }

  const requested = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (
    requested &&
    (AI_CONNECTIONS as readonly string[]).includes(requested)
  ) {
    const connection = requested as AiConnection;
    if (available.includes(connection)) {
      return connection;
    }
  }

  return available[0];
}

export function getProviderConfig(
  selection?: AiModelSelection,
): ProviderConfig | null {
  if (selection) {
    const model = getConnectionModel(
      selection.connection,
      selection.modelId,
    );
    const apiKey = apiKeyFor(selection.connection);
    if (!model || !apiKey) {
      return null;
    }
    return {
      provider: selection.connection,
      apiKey,
      model: model.slug,
    };
  }

  const connection = getDefaultAiConnection();
  if (!connection) {
    return null;
  }

  const apiKey = apiKeyFor(connection);
  const defaultModel = getModelsForConnection(connection)[0];
  if (!apiKey || !defaultModel) {
    return null;
  }

  return {
    provider: connection,
    apiKey,
    model: modelOverrideFor(connection) ?? defaultModel.slug,
  };
}

export function hasAiCredentials(): boolean {
  return getConfiguredAiConnections().length > 0;
}

export function hasConnectionCredentials(
  connection: AiConnection,
): boolean {
  return apiKeyFor(connection) !== null;
}

export function hasOpenRouterCredentials(): boolean {
  return apiKeyFor("openrouter") !== null;
}

function estimateCost(
  provider: AiProviderName,
  model: string,
  tokens: TokenUsage,
): number {
  const pricing = MODEL_PRICING[model] ?? DEFAULT_PRICING[provider];
  return roundCost(
    (tokens.input / 1_000_000) * pricing.inputPerMillion +
      (tokens.output / 1_000_000) * pricing.outputPerMillion,
  );
}

function extractJsonObject(text: string): unknown {
  const stripped = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf("{");
    const lastBrace = stripped.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace <= firstBrace) {
      throw new AiProviderError(
        "El proveedor de IA no devolvió un objeto JSON válido.",
      );
    }
    try {
      return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
    } catch {
      throw new AiProviderError(
        "El proveedor de IA devolvió JSON malformado.",
      );
    }
  }
}

interface OpenAiCompatibleResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
      refusal?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cost?: number;
  };
}

interface ProviderGeneration {
  text: string;
  tokens: TokenUsage;
  actualCostUsd?: number;
}

function parseOpenAiCompatibleResponse(
  data: OpenAiCompatibleResponse,
  providerLabel: string,
): ProviderGeneration {
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || text.trim().length === 0) {
    const finishReason = data.choices?.[0]?.finish_reason;
    const detail =
      finishReason === "length"
        ? " Se agotó el límite de tokens antes de generar la respuesta (probablemente consumido por razonamiento)."
        : "";
    throw new AiProviderError(
      `${providerLabel} no devolvió contenido utilizable.${detail}`,
    );
  }

  const input = data.usage?.prompt_tokens ?? 0;
  const output = data.usage?.completion_tokens ?? 0;

  return {
    text,
    tokens: {
      input,
      output,
      total: data.usage?.total_tokens ?? input + output,
    },
    actualCostUsd:
      typeof data.usage?.cost === "number" ? data.usage.cost : undefined,
  };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

async function callOpenAi(
  config: ProviderConfig,
  system: string,
  user: string,
  thinkingLevel: ThinkingLevel | undefined,
): Promise<ProviderGeneration> {
  const body: Record<string, unknown> = {
    model: config.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  };

  if (thinkingLevel && thinkingLevel !== "none") {
    body.reasoning_effort = thinkingLevel;
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new AiProviderError(
      `OpenAI no está disponible (HTTP ${response.status}).`,
    );
  }

  const data = (await response.json()) as OpenAiCompatibleResponse;
  return parseOpenAiCompatibleResponse(data, "OpenAI");
}

async function callOpenRouter(
  config: ProviderConfig,
  system: string,
  user: string,
  thinkingLevel: ThinkingLevel | undefined,
): Promise<ProviderGeneration> {
  const body: Record<string, unknown> = {
    model: config.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
    response_format: { type: "json_object" },
  };

  if (thinkingLevel === "none") {
    body.reasoning = { enabled: false };
  } else if (thinkingLevel) {
    body.reasoning = {
      effort: thinkingLevel,
      exclude: true,
    };
  }

  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
        "HTTP-Referer":
          process.env.OPENROUTER_SITE_URL?.trim() || "http://localhost:3000",
        "X-OpenRouter-Title":
          process.env.OPENROUTER_APP_TITLE?.trim() || "Orinoco Procura AI",
      },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    throw new AiProviderError(
      `OpenRouter no está disponible (HTTP ${response.status}).`,
    );
  }

  const data = (await response.json()) as OpenAiCompatibleResponse;
  return parseOpenAiCompatibleResponse(data, "OpenRouter");
}

async function callGemini(
  config: ProviderConfig,
  system: string,
  user: string,
  thinkingLevel: ThinkingLevel | undefined,
): Promise<ProviderGeneration> {
  const model = encodeURIComponent(config.model);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const generationConfig: Record<string, unknown> = {
    temperature: 0,
    responseMimeType: "application/json",
  };

  if (thinkingLevel && thinkingLevel !== "none") {
    generationConfig.thinkingConfig = { thinkingLevel };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig,
    }),
  });

  if (!response.ok) {
    throw new AiProviderError(
      `Gemini no está disponible (HTTP ${response.status}).`,
    );
  }

  const data = (await response.json()) as GeminiResponse;
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new AiProviderError("Gemini no devolvió contenido utilizable.");
  }

  const input = data.usageMetadata?.promptTokenCount ?? 0;
  const output = data.usageMetadata?.candidatesTokenCount ?? 0;

  return {
    text,
    tokens: {
      input,
      output,
      total: data.usageMetadata?.totalTokenCount ?? input + output,
    },
  };
}

export async function callAiJson(input: {
  system: string;
  user: string;
  selection?: AiModelSelection;
  thinkingLevel?: ThinkingLevel;
}): Promise<ProviderCallResult> {
  const config = getProviderConfig(input.selection);
  if (!config) {
    throw new AiProviderError(
      "No hay una configuración de IA válida. Revisa la conexión y la clave de acceso.",
    );
  }

  const startedAt = Date.now();

  try {
    let result: ProviderGeneration;

    if (config.provider === "openai") {
      result = await callOpenAi(
        config,
        input.system,
        input.user,
        input.thinkingLevel,
      );
    } else if (config.provider === "openrouter") {
      result = await callOpenRouter(
        config,
        input.system,
        input.user,
        input.thinkingLevel,
      );
    } else {
      result = await callGemini(
        config,
        input.system,
        input.user,
        input.thinkingLevel,
      );
    }

    return {
      provider: config.provider,
      model: config.model,
      text: result.text,
      tokens: result.tokens,
      estimatedCostUsd:
        result.actualCostUsd ??
        estimateCost(config.provider, config.model, result.tokens),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    if (error instanceof AiProviderError) {
      throw error;
    }
    throw new AiProviderError(
      "No fue posible contactar al proveedor de IA.",
    );
  }
}

export { extractJsonObject };
