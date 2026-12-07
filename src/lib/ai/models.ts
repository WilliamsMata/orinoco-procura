export const THINKING_LEVELS = [
  "max",
  "xhigh",
  "high",
  "medium",
  "low",
  "minimal",
  "none",
] as const;

export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export const THINKING_LEVEL_LABELS: Record<ThinkingLevel, string> = {
  max: "Máximo",
  xhigh: "Muy alto",
  high: "Alto",
  medium: "Medio",
  low: "Bajo",
  minimal: "Mínimo",
  none: "Sin razonamiento",
};

export const AI_MODEL_PROVIDERS = [
  "openai",
  "google",
  "anthropic",
  "deepseek",
] as const;

export type AiModelProvider = (typeof AI_MODEL_PROVIDERS)[number];

export const AI_PROVIDER_LABELS: Record<AiModelProvider, string> = {
  openai: "OpenAI",
  google: "Gemini",
  anthropic: "Anthropic",
  deepseek: "DeepSeek",
};

export const AI_CONNECTIONS = ["openai", "gemini", "openrouter"] as const;
export type AiConnection = (typeof AI_CONNECTIONS)[number];

export const AI_CONNECTION_LABELS: Record<AiConnection, string> = {
  openai: "OpenAI directo",
  gemini: "Gemini directo",
  openrouter: "OpenRouter",
};

export interface AiCatalogModel {
  id: string;
  provider: AiModelProvider;
  label: string;
  slug: string;
  thinkingLevels: ThinkingLevel[];
  defaultThinkingLevel: ThinkingLevel;
}

export interface AiConnectionModel extends AiCatalogModel {
  connection: AiConnection;
}

const OPENROUTER_MODELS: AiCatalogModel[] = [
  {
    id: "openai-luna",
    provider: "openai",
    label: "Luna",
    slug: "~openai/gpt-luna-latest",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low", "none"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "openai-terra",
    provider: "openai",
    label: "Terra",
    slug: "~openai/gpt-terra-latest",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low", "none"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "openai-sol",
    provider: "openai",
    label: "Sol",
    slug: "~openai/gpt-sol-latest",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "google-hydrogen",
    provider: "google",
    label: "Hydrogen",
    slug: "~google/gemini-hydrogen-latest",
    thinkingLevels: ["xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "google-neon",
    provider: "google",
    label: "Neon",
    slug: "~google/gemini-neon-latest",
    thinkingLevels: ["xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "anthropic-haiku-5.5",
    provider: "anthropic",
    label: "Haiku 5.5",
    slug: "anthropic/claude-haiku-5.5",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low", "none"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "anthropic-sonnet-5.5",
    provider: "anthropic",
    label: "Sonnet 5.5",
    slug: "anthropic/claude-sonnet-5.5",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "high",
  },
  {
    id: "anthropic-opus-5.5",
    provider: "anthropic",
    label: "Opus 5.5",
    slug: "anthropic/claude-opus-5.5",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "high",
  },
  {
    id: "deepseek-v4.1-flash",
    provider: "deepseek",
    label: "V4.1 Flash",
    slug: "deepseek/deepseek-v4.1-flash",
    thinkingLevels: ["max", "high", "low", "none"],
    defaultThinkingLevel: "high",
  },
];

const OPENAI_DIRECT_MODELS: AiCatalogModel[] = [
  {
    id: "openai-luna",
    provider: "openai",
    label: "Luna",
    slug: "gpt-6-luna",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low", "none"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "openai-terra",
    provider: "openai",
    label: "Terra",
    slug: "gpt-6.1-terra",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low", "none"],
    defaultThinkingLevel: "medium",
  },
  {
    id: "openai-sol",
    provider: "openai",
    label: "Sol",
    slug: "gpt-6.2-sol",
    thinkingLevels: ["max", "xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "medium",
  },
];

const GEMINI_DIRECT_MODELS: AiCatalogModel[] = [
  {
    id: "google-hydrogen",
    provider: "google",
    label: "Hydrogen",
    slug: "gemini-4-hydrogen",
    thinkingLevels: ["xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "high",
  },
  {
    id: "google-neon",
    provider: "google",
    label: "Neon",
    slug: "gemini-4-neon",
    thinkingLevels: ["xhigh", "high", "medium", "low"],
    defaultThinkingLevel: "high",
  },
];

function withConnection(
  connection: AiConnection,
  models: AiCatalogModel[],
): AiConnectionModel[] {
  return models.map((model) => ({ ...model, connection }));
}

export const AI_MODELS_BY_CONNECTION: Record<
  AiConnection,
  AiConnectionModel[]
> = {
  openai: withConnection("openai", OPENAI_DIRECT_MODELS),
  gemini: withConnection("gemini", GEMINI_DIRECT_MODELS),
  openrouter: withConnection("openrouter", OPENROUTER_MODELS),
};

/** Catálogo de OpenRouter: mantiene compatibilidad con la UI existente. */
export const AI_MODELS = AI_MODELS_BY_CONNECTION.openrouter;

export const DEFAULT_AI_CONNECTION: AiConnection = "openai";
export const DEFAULT_AI_MODEL_ID = "openai-luna";

export function getModelsForConnection(
  connection: AiConnection,
): AiConnectionModel[] {
  return AI_MODELS_BY_CONNECTION[connection];
}

export function getConnectionModel(
  connection: AiConnection,
  modelId: string | null | undefined,
): AiConnectionModel | null {
  if (!modelId) {
    return null;
  }
  return (
    AI_MODELS_BY_CONNECTION[connection].find(
      (model) => model.id === modelId,
    ) ?? null
  );
}

export function getModelsForConnectionAndProvider(
  connection: AiConnection,
  provider: AiModelProvider,
): AiConnectionModel[] {
  return AI_MODELS_BY_CONNECTION[connection].filter(
    (model) => model.provider === provider,
  );
}

export function getModelsForProvider(
  provider: AiModelProvider,
): AiConnectionModel[] {
  return AI_MODELS_BY_CONNECTION.openrouter.filter(
    (model) => model.provider === provider,
  );
}

export function getAiModel(
  modelId: string | null | undefined,
): AiConnectionModel | null {
  return getConnectionModel("openrouter", modelId);
}

export function resolveThinkingLevel(
  model: AiCatalogModel,
  requested: string | null | undefined,
): ThinkingLevel {
  if (
    requested &&
    (THINKING_LEVELS as readonly string[]).includes(requested) &&
    model.thinkingLevels.includes(requested as ThinkingLevel)
  ) {
    return requested as ThinkingLevel;
  }
  return model.defaultThinkingLevel;
}
