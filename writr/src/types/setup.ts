export type LLMProvider = "ollama" | "claude" | "gemini" | "openai" | "deepseek" | "grok";

export interface SetupConfig {
  ollamaInstalled: boolean;
  embedModelInstalled: boolean;
  chatModelType: "local" | "byok";
  localModel?: string;
  byokProvider?: LLMProvider;
  byokApiKey?: string;
}

export interface ProviderInfo {
  id: LLMProvider;
  name: string;
  tag: string;
  badgeColor: string;
  defaultModel: string;
  keyPlaceholder: string;
}

export interface LocalModelTier {
  name: string;
  size: string;
  context: string;
  input: string;
  desc: string;
  recommended?: boolean;
}
