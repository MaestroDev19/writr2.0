import type { CloudProvider } from "@/types/agent";

export type ModelTier = "Budget" | "Balanced" | "Top";

export interface CloudModelOption {
  id: string;
  label: string;
  tier: ModelTier;
  recommended?: boolean;
}

export const MODEL_TIER_LABELS: Record<ModelTier, string> = {
  Budget: "Token-saving",
  Balanced: "Everyday writing",
  Top: "Top quality",
};

export const MODEL_TIER_ORDER: readonly ModelTier[] = ["Budget", "Balanced", "Top"];

export const CLOUD_MODELS: Record<CloudProvider, readonly CloudModelOption[]> = {
  claude: [
    { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", tier: "Budget" },
    { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", tier: "Budget" },
    { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", tier: "Balanced", recommended: true },
    { id: "claude-opus-5-5", label: "Claude Opus 5.5", tier: "Top" },
    { id: "claude-fable-5-2", label: "Claude Fable 5.2", tier: "Top" },
  ],
  gemini: [
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", tier: "Budget" },
    { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", tier: "Budget" },
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", tier: "Balanced", recommended: true },
    { id: "gemini-4-neon", label: "Gemini 4 Neon", tier: "Balanced" },
    { id: "gemini-4-carbon", label: "Gemini 4 Carbon", tier: "Top" },
  ],
  openai: [
    { id: "gpt-5.4-nano", label: "GPT-5.4 Nano", tier: "Budget" },
    { id: "gpt-6-luna", label: "GPT-6 Luna", tier: "Budget" },
    { id: "gpt-6.1-terra", label: "GPT-6.1 Terra", tier: "Balanced" },
    { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", tier: "Balanced", recommended: true },
    { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", tier: "Top" },
  ],
  deepseek: [
    { id: "deepseek-chat", label: "DeepSeek Chat", tier: "Budget" },
    { id: "deepseek-flash", label: "DeepSeek Flash", tier: "Balanced", recommended: true },
    { id: "deepseek-reasoner", label: "DeepSeek Reasoner", tier: "Balanced" },
    { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro", tier: "Top" },
  ],
  grok: [
    { id: "grok-3-mini", label: "Grok 3 Mini", tier: "Budget" },
    { id: "grok-3-fast", label: "Grok 3 Fast", tier: "Budget" },
    { id: "grok-4.3", label: "Grok 4.3", tier: "Balanced", recommended: true },
    { id: "grok-4.7", label: "Grok 4.7", tier: "Top" },
  ],
};

export function getDefaultCloudModel(provider: CloudProvider): string {
  const list = CLOUD_MODELS[provider];
  const recommended = list.find((item) => item.recommended);
  return recommended?.id ?? list[0]?.id ?? "";
}

export function findCloudModelOption(
  provider: CloudProvider,
  modelId: string,
): CloudModelOption | undefined {
  return CLOUD_MODELS[provider].find((item) => item.id === modelId);
}
