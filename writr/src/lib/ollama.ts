import * as v from "valibot";

import { nativeFetch } from "@/lib/http";
import { LoopbackUrlSchema } from "@/lib/settings";

const OllamaTagItemSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1)),
  size: v.optional(v.number()),
});

const OllamaTagsResponseSchema = v.object({
  models: v.optional(v.array(OllamaTagItemSchema), []),
});

const EMBEDDING_MODEL_PATTERNS = [
  "embed",
  "bge-",
  "minilm",
  "e5-",
  "gte-",
  "snowflake-arctic-embed",
];

const FRIENDLY_LOCAL_LABELS: Record<string, string> = {
  "gemma4:e4b": "Gemma 4",
  "qwen3.5:4b": "Qwen 3.5",
  "granite4.1:3b": "Granite 4.1",
  "gemma4:e2b": "Gemma 4 Mini",
};

export interface InstalledChatModel {
  name: string;
  label: string;
}

export interface OllamaStatus {
  online: boolean;
  models: string[];
  hasEmbed: boolean;
  hasChat: boolean;
}

async function fetchOllamaTagEntries(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<{ name: string; size?: number }[]> {
  const validBaseUrl = v.parse(LoopbackUrlSchema, baseUrl).replace(/\/+$/, "");
  const res = await nativeFetch(`${validBaseUrl}/api/tags`, {
    method: "GET",
    signal,
  });

  if (!res.ok) {
    throw new Error(`Could not reach Ollama (${res.status}).`);
  }

  const rawJson: unknown = await res.json();
  const parsed = v.parse(OllamaTagsResponseSchema, rawJson);
  return parsed.models;
}

export function isEmbeddingModelName(name: string): boolean {
  const lower = name.toLowerCase();
  return EMBEDDING_MODEL_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function formatLocalModelLabel(name: string): string {
  const normalized = name.toLowerCase();
  return FRIENDLY_LOCAL_LABELS[normalized] ?? name;
}

export function filterInstalledChatModels(
  rawModels: readonly { name: string }[],
): InstalledChatModel[] {
  const seen = new Set<string>();
  const chatModels: InstalledChatModel[] = [];

  for (const item of rawModels) {
    const trimmed = item.name.trim();
    if (!trimmed || isEmbeddingModelName(trimmed) || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    chatModels.push({
      name: trimmed,
      label: formatLocalModelLabel(trimmed),
    });
  }

  return chatModels;
}

export async function fetchInstalledChatModels(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<InstalledChatModel[]> {
  const entries = await fetchOllamaTagEntries(baseUrl, signal);
  return filterInstalledChatModels(entries);
}

export async function checkOllamaStatus(
  baseUrl: string,
  embedModel = "nomic-embed-text",
  signal?: AbortSignal,
): Promise<OllamaStatus> {
  const entries = await fetchOllamaTagEntries(baseUrl, signal);
  const models = entries.map((item) => item.name.toLowerCase());
  const normalizedEmbed = embedModel.trim().toLowerCase();
  const chatModels = filterInstalledChatModels(entries);

  return {
    online: true,
    models,
    hasEmbed: normalizedEmbed.length > 0 && models.some((name) => name.includes(normalizedEmbed)),
    hasChat: chatModels.length > 0,
  };
}
