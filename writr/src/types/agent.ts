export type AiMode = "local" | "cloud";

export type CloudProvider = "claude" | "gemini" | "openai" | "deepseek" | "grok";

export type ContextTier = 4096 | 8192 | 16384;

export interface LocalAiConfig {
  mode: "local";
  provider: "ollama";
  model: string;
  baseUrl: string;
  numCtx: ContextTier;
  keepAlive: string;
  autoStart: boolean;
}

export interface CloudAiConfig {
  mode: "cloud";
  provider: CloudProvider;
  model: string;
  contextLimit: number;
  hasApiKey: boolean;
  keyHint?: string;
}

export type ActiveAiConfig = LocalAiConfig | CloudAiConfig;

export interface AiSettings {
  activeMode: AiMode;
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
