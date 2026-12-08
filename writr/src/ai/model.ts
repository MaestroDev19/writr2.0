import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatDeepSeek } from "@langchain/deepseek";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatOllama, OllamaEmbeddings } from "@langchain/ollama";
import { ChatOpenAI } from "@langchain/openai";
import { ChatXAI } from "@langchain/xai";
import * as v from "valibot";
import { getProviderApiKey, LocalAiConfigSchema, OllamaRuntimeConfigSchema } from "@/lib/settings";
import type {
  ActiveAiConfig,
  AiEngineConfig,
  BuiltCloudModel,
  BuiltEmbeddingModel,
  BuiltModel,
  CloudAiConfig,
  LocalAiConfig,
  OllamaRuntimeConfig,
} from "@/types/agent";

const CLOUD_TIMEOUT_MS = 30_000;
const CLOUD_MAX_RETRIES = 2;
const LOCAL_MAX_RETRIES = 2;
const DEFAULT_EMBED_DIMENSIONS = 768;

const CloudAiConfigSchema = v.object({
  mode: v.literal("cloud"),
  provider: v.picklist(["claude", "gemini", "openai", "deepseek", "grok"]),
  model: v.pipe(v.string(), v.trim(), v.minLength(1, "Cloud model is required.")),
  apiKey: v.pipe(v.string(), v.trim(), v.minLength(1, "API key is required.")),
});

export function ActiveAiConfigBuilder(aiConfig: AiEngineConfig): ActiveAiConfig {
  return aiConfig.activeMode === "local" ? aiConfig.local : aiConfig.cloud;
}

function createLocalChatModel(
  localConfig: LocalAiConfig,
  runtime: OllamaRuntimeConfig,
): BaseChatModel {
  return new ChatOllama({
    model: localConfig.model,
    baseUrl: runtime.baseUrl,
    numCtx: localConfig.numCtx,
    keepAlive: localConfig.keepAlive,
    maxRetries: LOCAL_MAX_RETRIES,
  });
}

function createCloudChatModel(
  provider: CloudAiConfig["provider"],
  model: string,
  apiKey: string,
): BaseChatModel {
  const shared = { apiKey, model, maxRetries: CLOUD_MAX_RETRIES };

  switch (provider) {
    case "claude":
      return new ChatAnthropic({ ...shared, clientOptions: { timeout: CLOUD_TIMEOUT_MS } });
    case "gemini":
      return new ChatGoogleGenerativeAI(shared);
    case "openai":
      return new ChatOpenAI({ ...shared, timeout: CLOUD_TIMEOUT_MS });
    case "deepseek":
      return new ChatDeepSeek({ ...shared, timeout: CLOUD_TIMEOUT_MS });
    case "grok":
      return new ChatXAI(shared);
  }
}

export function localModelBuilder(
  localConfig: LocalAiConfig,
  runtime: OllamaRuntimeConfig,
): BuiltModel {
  const validLocal = v.parse(LocalAiConfigSchema, localConfig);
  if (!validLocal.model) {
    throw new Error("Local chat model is not configured.");
  }
  const validRuntime = v.parse(OllamaRuntimeConfigSchema, runtime);
  return {
    model: createLocalChatModel(validLocal, validRuntime),
    provider: "ollama",
    modelName: validLocal.model,
  };
}

export function cloudModelBuilder(cloudConfig: CloudAiConfig): BuiltCloudModel {
  const { provider, model, apiKey } = v.parse(CloudAiConfigSchema, cloudConfig);
  return {
    model: createCloudChatModel(provider, model, apiKey),
    provider,
    modelName: model,
  };
}

export function embeddingModelBuilder(runtime: OllamaRuntimeConfig): BuiltEmbeddingModel {
  const { baseUrl, embedModel, embedKeepAlive } = v.parse(OllamaRuntimeConfigSchema, runtime);
  return {
    embeddings: new OllamaEmbeddings({
      model: embedModel,
      baseUrl,
      keepAlive: embedKeepAlive,
      truncate: true,
      maxRetries: LOCAL_MAX_RETRIES,
    }),
    modelName: embedModel,
    dimensions: DEFAULT_EMBED_DIMENSIONS,
  };
}

export async function modelBuilder(aiConfig: AiEngineConfig): Promise<BuiltModel> {
  const active = ActiveAiConfigBuilder(aiConfig);
  if (active.mode === "local") {
    return localModelBuilder(active, aiConfig.ollama);
  }
  const apiKey = active.apiKey?.trim() || (await getProviderApiKey(active.provider)) || "";
  return cloudModelBuilder({ ...active, apiKey });
}
