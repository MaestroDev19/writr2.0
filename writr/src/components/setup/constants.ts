import { BookOpen, Bot, HardDrive, ShieldCheck, Sparkles } from "lucide-react";
import { getDefaultCloudModel } from "@/constants/models";
import type { LocalModelTier, ProviderInfo } from "@/types";

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "claude",
    name: "Anthropic Claude",
    tag: "High Reasoning",
    badgeColor: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    defaultModel: getDefaultCloudModel("claude"),
    keyPlaceholder: "sk-ant-...",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    tag: "Long Context",
    badgeColor: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
    defaultModel: getDefaultCloudModel("gemini"),
    keyPlaceholder: "AIzaSy...",
  },
  {
    id: "openai",
    name: "OpenAI",
    tag: "Industry Standard",
    badgeColor: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    defaultModel: getDefaultCloudModel("openai"),
    keyPlaceholder: "sk-proj-...",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    tag: "Cost Effective",
    badgeColor: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
    defaultModel: getDefaultCloudModel("deepseek"),
    keyPlaceholder: "sk-...",
  },
  {
    id: "grok",
    name: "xAI Grok",
    tag: "Real-time Knowledge",
    badgeColor: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
    defaultModel: getDefaultCloudModel("grok"),
    keyPlaceholder: "xai-...",
  },
];

export const LOCAL_TIERS: LocalModelTier[] = [
  {
    name: "gemma4:e4b",
    size: "6.6GB - 9.5GB",
    context: "128K",
    input: "Text, Image",
    desc: "Google Gemma 4 · High quality scene drafting and creative dialogue (Recommended).",
    recommended: true,
  },
  {
    name: "qwen3.5:4b",
    size: "3.3GB - 4.0GB",
    context: "256K",
    input: "Text, Image",
    desc: "Qwen 3.5 · Huge 256K memory. Ideal for keeping long manuscripts consistent.",
    recommended: false,
  },
  {
    name: "granite4.1:3b",
    size: "2.1GB",
    context: "128K",
    input: "Text",
    desc: "IBM Granite 4.1 · Ultra-compact (2.1GB). Runs comfortably on any standard laptop.",
    recommended: false,
  },
  {
    name: "gemma4:e2b",
    size: "4.6GB - 7.5GB",
    context: "128K",
    input: "Text, Image",
    desc: "Google Gemma 2B · Quick responses with very low memory usage.",
    recommended: false,
  },
];

export const SETUP_STEPS = [
  { title: "Welcome", icon: BookOpen },
  { title: "AI Engine", icon: HardDrive },
  { title: "Smart Search", icon: Sparkles },
  { title: "Assistant", icon: Bot },
  { title: "Ready", icon: ShieldCheck },
] as const;
