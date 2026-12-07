import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callAiJson, getProviderConfig } from "@/lib/ai/provider";

const ENV_KEYS = [
  "AI_PROVIDER",
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "OPENAI_MODEL",
  "GEMINI_MODEL",
  "OPENROUTER_MODEL",
] as const;

const originalEnv = new Map<string, string | undefined>();

beforeEach(() => {
  for (const key of ENV_KEYS) {
    originalEnv.set(key, process.env[key]);
    delete process.env[key];
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    const original = originalEnv.get(key);
    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
  originalEnv.clear();
});

describe("selección de proveedor de IA", () => {
  it("detecta OpenRouter cuando es la única clave configurada", () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter";
    expect(getProviderConfig()).toEqual({
      provider: "openrouter",
      apiKey: "test-openrouter",
      model: "~openai/gpt-luna-latest",
    });
  });

  it("usa el modelo más reciente por defecto con OpenAI directo", () => {
    process.env.OPENAI_API_KEY = "test-openai";
    expect(getProviderConfig()).toEqual({
      provider: "openai",
      apiKey: "test-openai",
      model: "gpt-6-luna",
    });
  });

  it("usa el modelo más reciente por defecto con Gemini directo", () => {
    process.env.GEMINI_API_KEY = "test-gemini";
    expect(getProviderConfig()).toEqual({
      provider: "gemini",
      apiKey: "test-gemini",
      model: "gemini-4-hydrogen",
    });
  });

  it("mantiene la prioridad OpenAI → Gemini → OpenRouter por defecto", () => {
    process.env.OPENAI_API_KEY = "test-openai";
    process.env.GEMINI_API_KEY = "test-gemini";
    process.env.OPENROUTER_API_KEY = "test-openrouter";
    expect(getProviderConfig()?.provider).toBe("openai");
  });

  it("permite forzar OpenRouter con AI_PROVIDER", () => {
    process.env.AI_PROVIDER = "openrouter";
    process.env.OPENAI_API_KEY = "test-openai";
    process.env.OPENROUTER_API_KEY = "test-openrouter";
    process.env.OPENROUTER_MODEL = "google/gemini-2.0-flash-001";
    expect(getProviderConfig()).toEqual({
      provider: "openrouter",
      apiKey: "test-openrouter",
      model: "google/gemini-2.0-flash-001",
    });
  });

  it("usa el modelo del catálogo a través de OpenRouter", () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter";
    expect(
      getProviderConfig({
        connection: "openrouter",
        modelId: "openai-luna",
      }),
    ).toEqual({
      provider: "openrouter",
      apiKey: "test-openrouter",
      model: "~openai/gpt-luna-latest",
    });
  });

  it("usa los IDs directos de OpenAI y Gemini al elegir conexión", () => {
    process.env.OPENAI_API_KEY = "test-openai";
    process.env.GEMINI_API_KEY = "test-gemini";
    expect(
      getProviderConfig({
        connection: "openai",
        modelId: "openai-sol",
      }),
    ).toMatchObject({
      provider: "openai",
      model: "gpt-6.2-sol",
    });
    expect(
      getProviderConfig({
        connection: "gemini",
        modelId: "google-neon",
      }),
    ).toMatchObject({
      provider: "gemini",
      model: "gemini-4-neon",
    });
  });

  it("cae en la primera conexión disponible si AI_PROVIDER no tiene clave", () => {
    process.env.AI_PROVIDER = "openrouter";
    process.env.OPENAI_API_KEY = "test-openai";
    expect(getProviderConfig()).toMatchObject({
      provider: "openai",
      model: "gpt-6-luna",
    });
  });

  it("devuelve null sin claves configuradas", () => {
    expect(getProviderConfig()).toBeNull();
  });

  it("llama a OpenRouter con endpoint, cabeceras y costo real", async () => {
    process.env.AI_PROVIDER = "openrouter";
    process.env.OPENROUTER_API_KEY = "test-openrouter";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"quotes":[]}' } }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 5,
            total_tokens: 15,
            cost: 0.0001,
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await callAiJson({
      system: "sistema",
      user: "usuario",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer test-openrouter",
      "HTTP-Referer": "http://localhost:3000",
      "X-OpenRouter-Title": "Orinoco Procura AI",
    });
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: "~openai/gpt-luna-latest",
      response_format: { type: "json_object" },
    });
    expect(body).not.toHaveProperty("max_tokens");
    expect(result.provider).toBe("openrouter");
    expect(result.tokens).toEqual({ input: 10, output: 5, total: 15 });
    expect(result.estimatedCostUsd).toBe(0.0001);
  });

  it("envía modelo y razonamiento a OpenAI directo", async () => {
    process.env.OPENAI_API_KEY = "test-openai";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"quotes":[]}' } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await callAiJson({
      system: "sistema",
      user: "usuario",
      selection: { connection: "openai", modelId: "openai-luna" },
      thinkingLevel: "high",
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer test-openai",
    });
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: "gpt-6-luna",
      reasoning_effort: "high",
    });
    expect(body).not.toHaveProperty("max_completion_tokens");
  });

  it("envía modelo y thinkingLevel a Gemini directo", async () => {
    process.env.GEMINI_API_KEY = "test-gemini";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: '{"quotes":[]}' }] } },
          ],
          usageMetadata: {
            promptTokenCount: 10,
            candidatesTokenCount: 5,
            totalTokenCount: 15,
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await callAiJson({
      system: "sistema",
      user: "usuario",
      selection: { connection: "gemini", modelId: "google-hydrogen" },
      thinkingLevel: "high",
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toContain("gemini-4-hydrogen:generateContent");
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig).toMatchObject({
      thinkingConfig: { thinkingLevel: "high" },
    });
    expect(body.generationConfig).not.toHaveProperty("maxOutputTokens");
    expect(result.provider).toBe("gemini");
  });

  it("no impone límite de tokens en OpenRouter y conserva el nivel de razonamiento", async () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            { finish_reason: "stop", message: { content: '{"quotes":[]}' } },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await callAiJson({
      system: "sistema",
      user: "usuario",
      selection: { connection: "openrouter", modelId: "deepseek-v4.1-flash" },
      thinkingLevel: "low",
    });

    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(init.body));
    expect(body).not.toHaveProperty("max_tokens");
    expect(body.reasoning).toEqual({ effort: "low", exclude: true });
  });

  it("desactiva el razonamiento en OpenRouter cuando el nivel es none", async () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            { finish_reason: "stop", message: { content: '{"quotes":[]}' } },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await callAiJson({
      system: "sistema",
      user: "usuario",
      selection: { connection: "openrouter", modelId: "deepseek-v4.1-flash" },
      thinkingLevel: "none",
    });

    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(init.body));
    expect(body).not.toHaveProperty("max_tokens");
    expect(body.reasoning).toEqual({ enabled: false });
  });

  it("explica cuando el proveedor agota los tokens razonando", async () => {
    process.env.OPENROUTER_API_KEY = "test-openrouter";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: "length", message: { content: null } }],
          usage: { prompt_tokens: 10, completion_tokens: 100, total_tokens: 110 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAiJson({
        system: "sistema",
        user: "usuario",
        selection: {
          connection: "openrouter",
          modelId: "deepseek-v4.1-flash",
        },
        thinkingLevel: "low",
      }),
    ).rejects.toThrow(/agotó el límite de tokens/);
  });
});
