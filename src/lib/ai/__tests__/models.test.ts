import { describe, expect, it } from "vitest";
import {
  AI_MODELS,
  AI_MODELS_BY_CONNECTION,
  getAiModel,
  getConnectionModel,
  resolveThinkingLevel,
} from "@/lib/ai/models";

describe("catálogo de modelos de IA", () => {
  it("incluye los modelos más recientes solicitados", () => {
    expect(AI_MODELS.map((model) => model.label)).toEqual([
      "Luna",
      "Terra",
      "Sol",
      "Hydrogen",
      "Neon",
      "Haiku 5.5",
      "Sonnet 5.5",
      "Opus 5.5",
      "V4.1 Flash",
    ]);
    expect(getAiModel("openai-luna")?.slug).toBe(
      "~openai/gpt-luna-latest",
    );
    expect(getAiModel("google-hydrogen")?.slug).toBe(
      "~google/gemini-hydrogen-latest",
    );
    expect(getAiModel("deepseek-v4.1-flash")?.slug).toBe(
      "deepseek/deepseek-v4.1-flash",
    );
  });

  it("respeta los niveles de razonamiento disponibles por modelo", () => {
    const hydrogen = getAiModel("google-hydrogen");
    expect(hydrogen?.thinkingLevels).toEqual([
      "xhigh",
      "high",
      "medium",
      "low",
    ]);
    expect(hydrogen && resolveThinkingLevel(hydrogen, "max")).toBe(
      "medium",
    );

    const deepseek = getAiModel("deepseek-v4.1-flash");
    expect(deepseek?.thinkingLevels).toEqual(["max", "high", "low", "none"]);
    expect(deepseek && resolveThinkingLevel(deepseek, "medium")).toBe(
      "high",
    );

    const sol = getAiModel("openai-sol");
    expect(sol?.thinkingLevels).not.toContain("none");
  });

  it("define IDs y defaults correctos para OpenAI y Gemini directos", () => {
    expect(getConnectionModel("openai", "openai-luna")?.slug).toBe(
      "gpt-6-luna",
    );
    expect(getConnectionModel("openai", "openai-terra")?.slug).toBe(
      "gpt-6.1-terra",
    );
    expect(getConnectionModel("openai", "openai-sol")?.slug).toBe(
      "gpt-6.2-sol",
    );

    const hydrogen = getConnectionModel("gemini", "google-hydrogen");
    expect(hydrogen?.slug).toBe("gemini-4-hydrogen");
    expect(hydrogen?.defaultThinkingLevel).toBe("high");
    expect(getConnectionModel("gemini", "google-neon")?.slug).toBe(
      "gemini-4-neon",
    );

    expect(AI_MODELS_BY_CONNECTION.openai).toHaveLength(3);
    expect(AI_MODELS_BY_CONNECTION.gemini).toHaveLength(2);
    expect(AI_MODELS_BY_CONNECTION.openrouter).toHaveLength(9);
  });
});
