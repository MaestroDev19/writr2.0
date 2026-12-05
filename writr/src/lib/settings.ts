import * as v from "valibot";

import {
  deleteSecret,
  getSecret,
  getStoredSetupConfig,
  saveSecret,
  settingsStore,
} from "@/lib/store";
import type { AiSettings, CloudProvider } from "@/types/agent";

const AI_SETTINGS_KEY = "ai_settings";
const EXPORT_PATH_KEY = "export_path";

const CLOUD_PROVIDERS = ["claude", "gemini", "openai", "deepseek", "grok"] as const;
const CONTEXT_TIERS = [4096, 8192, 16384] as const;

export const LoopbackUrlSchema = v.pipe(
  v.string(),
  v.trim(),
  v.url("Enter a valid URL (for example http://127.0.0.1:11434)."),
  v.check((value) => {
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
      );
    } catch {
      return false;
    }
  }, "Local AI host must use localhost or 127.0.0.1."),
);

const LocalAiConfigSchema = v.object({
  mode: v.literal("local"),
  provider: v.literal("ollama"),
  model: v.pipe(v.string(), v.trim(), v.minLength(1)),
  baseUrl: LoopbackUrlSchema,
  numCtx: v.picklist(CONTEXT_TIERS),
  keepAlive: v.pipe(v.string(), v.trim(), v.minLength(1)),
  autoStart: v.boolean(),
});

const CloudAiConfigSchema = v.object({
  mode: v.literal("cloud"),
  provider: v.picklist(CLOUD_PROVIDERS),
  model: v.pipe(v.string(), v.trim(), v.minLength(1)),
  contextLimit: v.pipe(v.number(), v.integer(), v.minValue(1024)),
  hasApiKey: v.boolean(),
  keyHint: v.optional(v.string()),
});

export const AiSettingsSchema = v.object({
  activeMode: v.picklist(["local", "cloud"]),
  local: LocalAiConfigSchema,
  cloud: CloudAiConfigSchema,
});

export const DEFAULT_AI_SETTINGS: AiSettings = {
  activeMode: "local",
  local: {
    mode: "local",
    provider: "ollama",
    model: "gemma4:e4b",
    baseUrl: "http://127.0.0.1:11434",
    numCtx: 8192,
    keepAlive: "10m",
    autoStart: true,
  },
  cloud: {
    mode: "cloud",
    provider: "claude",
    model: "claude-sonnet-5-5",
    contextLimit: 16384,
    hasApiKey: false,
  },
};

function isCloudProvider(value: string): value is CloudProvider {
  return (CLOUD_PROVIDERS as readonly string[]).includes(value);
}

export function areAiSettingsEqual(a: AiSettings, b: AiSettings): boolean {
  return (
    a.activeMode === b.activeMode &&
    a.local.model === b.local.model &&
    a.cloud.provider === b.cloud.provider &&
    a.cloud.model === b.cloud.model &&
    a.cloud.hasApiKey === b.cloud.hasApiKey &&
    a.cloud.keyHint === b.cloud.keyHint
  );
}

function secretKeyForProvider(provider: CloudProvider): string {
  return `byok_api_key_${provider}`;
}

async function resolveVaultKeyStatus(
  provider: CloudProvider,
  fallbackHasKey: boolean,
  fallbackHint?: string,
): Promise<{ hasApiKey: boolean; keyHint?: string }> {
  try {
    const stored = await getSecret(secretKeyForProvider(provider));
    if (stored && stored.trim().length > 0) {
      return { hasApiKey: true, keyHint: stored.trim().slice(-4) };
    }
    return { hasApiKey: false };
  } catch {
    return { hasApiKey: fallbackHasKey, keyHint: fallbackHint };
  }
}

export async function getAiSettings(): Promise<AiSettings> {
  const raw = await settingsStore.get<unknown>(AI_SETTINGS_KEY);
  const parsed = v.safeParse(AiSettingsSchema, raw);
  if (parsed.success) {
    const vault = await resolveVaultKeyStatus(
      parsed.output.cloud.provider,
      parsed.output.cloud.hasApiKey,
      parsed.output.cloud.keyHint,
    );
    return {
      ...parsed.output,
      cloud: { ...parsed.output.cloud, ...vault },
    };
  }

  const legacy = await getStoredSetupConfig();
  if (!legacy) return DEFAULT_AI_SETTINGS;

  if (legacy.chat_mode === "byok") {
    const [rawProvider, rawModel] = legacy.chat_model.split(":");
    const provider: CloudProvider =
      rawProvider && isCloudProvider(rawProvider)
        ? rawProvider
        : DEFAULT_AI_SETTINGS.cloud.provider;
    const model = rawModel?.trim() || legacy.chat_model.trim() || DEFAULT_AI_SETTINGS.cloud.model;
    const vault = await resolveVaultKeyStatus(provider, true);
    return {
      ...DEFAULT_AI_SETTINGS,
      activeMode: "cloud",
      cloud: { ...DEFAULT_AI_SETTINGS.cloud, provider, model, ...vault },
    };
  }

  return {
    ...DEFAULT_AI_SETTINGS,
    activeMode: "local",
    local: {
      ...DEFAULT_AI_SETTINGS.local,
      model: legacy.chat_model.trim() || DEFAULT_AI_SETTINGS.local.model,
    },
  };
}

export async function saveAiSettings(next: AiSettings): Promise<AiSettings> {
  const validated = v.parse(AiSettingsSchema, next);
  const existingSetup = await getStoredSetupConfig();
  const mirroredSetup = {
    ...(existingSetup?.embed_model ? { embed_model: existingSetup.embed_model } : {}),
    chat_mode: validated.activeMode === "local" ? ("local" as const) : ("byok" as const),
    chat_model:
      validated.activeMode === "local"
        ? validated.local.model
        : `${validated.cloud.provider}:${validated.cloud.model}`,
    updated_at: new Date().toISOString(),
  };

  await settingsStore.set(AI_SETTINGS_KEY, validated);
  await settingsStore.set("setup_config", mirroredSetup);
  await settingsStore.save();
  return validated;
}

export const ExportPathSchema = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(500, "Path is too long."),
  v.check((value) => {
    if (value.length === 0) return true;
    if (value.includes("\0")) return false;
    if (/(^|[\\/])\.\.([\\/]|$)/.test(value)) return false;
    return /^[a-zA-Z]:[\\/]/.test(value) || value.startsWith("/") || value.startsWith("~/");
  }, "Enter a full folder path on your computer (for example C:\\Users\\you\\Documents\\Writr)."),
);

export async function getExportPath(): Promise<string> {
  const raw = await settingsStore.get<unknown>(EXPORT_PATH_KEY);
  const parsed = v.safeParse(ExportPathSchema, raw);
  return parsed.success ? parsed.output : "";
}

export async function saveExportPath(nextPath: string): Promise<string> {
  const validated = v.parse(ExportPathSchema, nextPath);
  await settingsStore.set(EXPORT_PATH_KEY, validated);
  await settingsStore.save();
  return validated;
}

export async function saveProviderApiKey(
  provider: CloudProvider,
  rawKey: string,
): Promise<{ keyHint: string }> {
  const trimmed = rawKey.trim();
  if (trimmed.length < 8) {
    throw new Error("Key looks too short. Paste the full key from your provider.");
  }
  await saveSecret(secretKeyForProvider(provider), trimmed);
  return { keyHint: trimmed.slice(-4) };
}

export async function clearProviderApiKey(provider: CloudProvider): Promise<void> {
  await deleteSecret(secretKeyForProvider(provider));
}
