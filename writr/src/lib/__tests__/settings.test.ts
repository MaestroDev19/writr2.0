import { beforeEach, describe, expect, it } from "bun:test";
import * as v from "valibot";

import { CLOUD_MODELS, getDefaultCloudModel } from "@/constants/models";
import {
  AiSettingsSchema,
  areAiSettingsEqual,
  DEFAULT_AI_SETTINGS,
  ExportPathSchema,
  getAiSettings,
  getExportPath,
  getProviderApiKey,
  getProviderKeyStatus,
  LoopbackUrlSchema,
  saveAiSettings,
  saveExportPath,
  saveProviderApiKey,
} from "@/lib/settings";
import { getStoredSetupConfig, settingsStore } from "@/lib/store";
import type { AiEngineConfig } from "@/types/agent";

const memoryStorage = new Map<string, string>();

const mockStorage: Storage = {
  get length() {
    return memoryStorage.size;
  },
  clear() {
    memoryStorage.clear();
  },
  getItem(key: string) {
    return memoryStorage.get(key) ?? null;
  },
  key(index: number) {
    return Array.from(memoryStorage.keys())[index] ?? null;
  },
  removeItem(key: string) {
    memoryStorage.delete(key);
  },
  setItem(key: string, value: string) {
    memoryStorage.set(key, value);
  },
};

beforeEach(() => {
  memoryStorage.clear();
  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
});

describe("settings validation and persistence", () => {
  it("accepts default AI settings and rejects non-loopback hosts", () => {
    expect(v.safeParse(AiSettingsSchema, DEFAULT_AI_SETTINGS).success).toBe(true);
    expect(v.safeParse(LoopbackUrlSchema, "https://example.com:11434").success).toBe(false);
    expect(v.safeParse(LoopbackUrlSchema, "http://localhost:11434").success).toBe(true);
  });

  it("exposes 4-6 models per cloud provider spanning Budget to Top", () => {
    for (const [provider, models] of Object.entries(CLOUD_MODELS)) {
      expect(models.length).toBeGreaterThanOrEqual(4);
      expect(models.length).toBeLessThanOrEqual(6);
      expect(models.some((m) => m.tier === "Budget")).toBe(true);
      expect(models.some((m) => m.tier === "Top")).toBe(true);
      const fallback = getDefaultCloudModel(provider as keyof typeof CLOUD_MODELS);
      expect(models.some((m) => m.id === fallback)).toBe(true);
    }
  });
});

describe("settings persistence", () => {
  it("saves and restores model changes within the same mode", async () => {
    const updated: AiEngineConfig = {
      ...DEFAULT_AI_SETTINGS,
      local: { ...DEFAULT_AI_SETTINGS.local, model: "qwen3.5:4b" },
    };

    await saveAiSettings(updated);
    const restored = await getAiSettings();
    const setupMirror = await getStoredSetupConfig();

    expect(areAiSettingsEqual(restored, updated)).toBe(true);
    expect(restored.local.model).toBe("qwen3.5:4b");
    expect(setupMirror?.chat_mode).toBe("local");
    expect(setupMirror?.chat_model).toBe("qwen3.5:4b");
  });

  it("saves and restores mode-to-mode switches while preserving both configs", async () => {
    await settingsStore.set("setup_config", {
      chat_mode: "local",
      chat_model: "gemma4:e4b",
    });

    const cloudSwitch: AiEngineConfig = {
      ...DEFAULT_AI_SETTINGS,
      activeMode: "cloud",
      local: { ...DEFAULT_AI_SETTINGS.local, model: "granite4.1:3b" },
      cloud: {
        ...DEFAULT_AI_SETTINGS.cloud,
        provider: "openai",
        model: "gpt-4o",
      },
    };

    await saveAiSettings(cloudSwitch);
    const restored = await getAiSettings();
    const setupMirror = await getStoredSetupConfig();

    expect(restored.activeMode).toBe("cloud");
    expect(restored.cloud.provider).toBe("openai");
    expect(restored.cloud.model).toBe("gpt-4o");
    expect(restored.local.model).toBe("granite4.1:3b");
    expect(setupMirror?.chat_mode).toBe("byok");
    expect(setupMirror?.chat_model).toBe("openai:gpt-4o");
  });

  it("validates, saves, and restores export folder path", async () => {
    const winPath = ["C:", "books", "exports"].join("\\");
    const badPath = ["C:", "books", "..", "other"].join("\\");

    expect(v.safeParse(ExportPathSchema, winPath).success).toBe(true);
    expect(v.safeParse(ExportPathSchema, "/home/writer/books").success).toBe(true);
    expect(v.safeParse(ExportPathSchema, "relative/path").success).toBe(false);
    expect(v.safeParse(ExportPathSchema, badPath).success).toBe(false);

    await saveExportPath(winPath);
    expect(await getExportPath()).toBe(winPath);
  });
});

describe("provider key isolation", () => {
  it("stores API keys per provider without conflict", async () => {
    await saveProviderApiKey("claude", "test-claude-1111");
    await saveProviderApiKey("openai", "test-openai-2222");

    expect(await getProviderApiKey("claude")).toBe("test-claude-1111");
    expect(await getProviderApiKey("openai")).toBe("test-openai-2222");
    expect(await getProviderApiKey("gemini")).toBeNull();
    expect(await getProviderKeyStatus("claude")).toEqual({ hasApiKey: true, keyHint: "1111" });
    expect(await getProviderKeyStatus("openai")).toEqual({ hasApiKey: true, keyHint: "2222" });
    expect(await getProviderKeyStatus("gemini")).toEqual({ hasApiKey: false });
  });
});

describe("assistant enabled toggle", () => {
  it("defaults missing enabled flag to true and persists false", async () => {
    const legacyRecord = {
      activeMode: DEFAULT_AI_SETTINGS.activeMode,
      ollama: DEFAULT_AI_SETTINGS.ollama,
      local: DEFAULT_AI_SETTINGS.local,
      cloud: DEFAULT_AI_SETTINGS.cloud,
    };
    await settingsStore.set("ai_settings", legacyRecord);
    const hydrated = await getAiSettings();
    expect(hydrated.enabled).toBe(true);

    const disabledConfig: AiEngineConfig = { ...DEFAULT_AI_SETTINGS, enabled: false };
    expect(areAiSettingsEqual(DEFAULT_AI_SETTINGS, disabledConfig)).toBe(false);
    await saveAiSettings(disabledConfig);
    const reloaded = await getAiSettings();
    expect(reloaded.enabled).toBe(false);
  });
});
