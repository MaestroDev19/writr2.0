import type { Embeddings } from "@langchain/core/embeddings";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

export type AiMode = "local" | "cloud";

export type CloudProvider = "claude" | "gemini" | "openai" | "deepseek" | "grok";

export type ContextTier = 4096 | 8192 | 16384;

export interface OllamaRuntimeConfig {
  baseUrl: string;
  autoStart: boolean;
  embedModel: string;
  embedKeepAlive: string;
}

export interface LocalAiConfig {
  mode: "local";
  provider: "ollama";
  model: string;
  numCtx: ContextTier;
  keepAlive: string;
}

export interface CloudAiConfig {
  mode: "cloud";
  provider: CloudProvider;
  model: string;
  contextLimit?: number;
  hasApiKey: boolean;
  apiKey?: string;
  keyHint?: string;
}

export type ActiveAiConfig = LocalAiConfig | CloudAiConfig;

export interface AiEngineConfig {
  activeMode: AiMode;
  ollama: OllamaRuntimeConfig;
  local: LocalAiConfig;
  cloud: CloudAiConfig;
}

export interface LLMSettings {
  temperature: number;
  maxTokens: number;
  topP: number;
}

export interface AgentSettings {
  id: string;
  name: string;
  description: string;
  modelOverride: string | null;
  systemPrompt: string;
  llmSettings: LLMSettings;
  contextChunks: number;
  updatedAt: string;
  extra?: Record<string, unknown>;
}

export interface BuiltCloudModel {
  model: BaseChatModel;
  provider: CloudAiConfig["provider"];
  modelName: CloudAiConfig["model"];
}

export interface BuiltModel {
  model: BaseChatModel;
  provider: "ollama" | CloudProvider;
  modelName: string;
}

export interface BuiltEmbeddingModel {
  embeddings: Embeddings;
  modelName: string;
  dimensions: number;
}
