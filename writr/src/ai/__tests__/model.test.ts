import { describe, expect, it } from "bun:test";

import {
  cloudModelBuilder,
  embeddingModelBuilder,
  localModelBuilder,
  modelBuilder,
} from "@/ai/model";
import { filterInstalledChatModels } from "@/lib/ollama";
import { DEFAULT_AI_SETTINGS } from "@/lib/settings";

describe("model builders", () => {
  it("builds local chat and embedding models from OllamaRuntimeConfig", () => {
    const localConfig = { ...DEFAULT_AI_SETTINGS.local, model: "gemma4:e4b" };
    const local = localModelBuilder(localConfig, DEFAULT_AI_SETTINGS.ollama);
    expect(local.provider).toBe("ollama");
    expect(local.modelName).toBe("gemma4:e4b");

    expect(() =>
      localModelBuilder(DEFAULT_AI_SETTINGS.local, DEFAULT_AI_SETTINGS.ollama),
    ).toThrow();

    expect(() =>
      localModelBuilder(DEFAULT_AI_SETTINGS.local, DEFAULT_AI_SETTINGS.ollama),
    ).toThrow();

    const embed = embeddingModelBuilder(DEFAULT_AI_SETTINGS.ollama);
    expect(embed.modelName).toBe("nomic-embed-text");
    expect(embed.dimensions).toBe(768);
  });

  it("rejects non-loopback Ollama host for embeddings", () => {
    expect(() =>
      embeddingModelBuilder({
        ...DEFAULT_AI_SETTINGS.ollama,
        baseUrl: "https://remote.example.com:11434",
      }),
    ).toThrow();
  });

  it("routes async modelBuilder to local or cloud and requires cloud apiKey", async () => {
    const fromLocal = await modelBuilder({
      ...DEFAULT_AI_SETTINGS,
      local: { ...DEFAULT_AI_SETTINGS.local, model: "gemma4:e4b" },
    });
    expect(fromLocal.provider).toBe("ollama");

    const fromCloud = cloudModelBuilder({
      ...DEFAULT_AI_SETTINGS.cloud,
      provider: "gemini",
      model: "gemini-3.8-flash",
      apiKey: "test-gemini-key-1234",
    });
    expect(fromCloud.provider).toBe("gemini");
    expect(fromCloud.modelName).toBe("gemini-3.8-flash");

    await expect(
      modelBuilder({
        ...DEFAULT_AI_SETTINGS,
        activeMode: "cloud",
        cloud: { ...DEFAULT_AI_SETTINGS.cloud, apiKey: "" },
      }),
    ).rejects.toThrow();
  });

  it("filters embedding models out of Ollama /api/tags chat list", () => {
    const models = filterInstalledChatModels([
      { name: "nomic-embed-text:latest" },
      { name: "mxbai-embed-large:latest" },
      { name: "gemma4:e4b" },
      { name: "llama3.2:3b" },
      { name: "gemma4:e4b" },
    ]);

    expect(models).toEqual([
      { name: "gemma4:e4b", label: "Gemma 4" },
      { name: "llama3.2:3b", label: "llama3.2:3b" },
    ]);
  });
});
