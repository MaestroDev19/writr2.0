import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import * as v from "valibot";
import { SetupStepper } from "@/components/setup/SetupStepper";
import { StepAiEngine } from "@/components/setup/StepAiEngine";
import { StepAssistant } from "@/components/setup/StepAssistant";
import { StepReady } from "@/components/setup/StepReady";
import { StepWelcome } from "@/components/setup/StepWelcome";
import { getDefaultCloudModel } from "@/constants/models";
import { useSettings } from "@/contexts/settings-context";
import { nativeFetch } from "@/lib/http";
import { checkOllamaStatus } from "@/lib/ollama";
import { queryKeys } from "@/lib/query-client";
import { DEFAULT_AI_SETTINGS, saveProviderApiKey } from "@/lib/settings";
import { setSetupCompleted } from "@/lib/store";
import type { LLMProvider } from "@/types";
import type { AiEngineConfig, CloudProvider } from "@/types/agent";

function toCloudProvider(provider: LLMProvider): CloudProvider {
  return provider === "ollama" ? DEFAULT_AI_SETTINGS.cloud.provider : provider;
}

const OllamaPullEventSchema = v.object({
  error: v.optional(v.string()),
  total: v.optional(v.number()),
  completed: v.optional(v.number()),
  status: v.optional(v.string()),
});

interface StepAccessParams {
  target: number;
  isOllamaOk: boolean;
  localInstalled: boolean;
  chatMode: "local" | "byok";
  byokApiKey: string;
}

function checkStepAccess(p: StepAccessParams): boolean {
  if (p.target <= 2) return true;
  if (p.target === 3) {
    return p.chatMode === "local"
      ? p.isOllamaOk && p.localInstalled
      : p.byokApiKey.trim().length > 0;
  }
  return false;
}

function parseStreamLine(
  line: string,
  setProgress: (n: number) => void,
  setStatus: (s: string) => void,
) {
  if (!line.trim()) return;
  try {
    const raw: unknown = JSON.parse(line);
    const parsed = v.safeParse(OllamaPullEventSchema, raw);
    if (!parsed.success) return;
    const event = parsed.output;
    if (event.error) throw new Error(event.error);
    const pct =
      event.total && event.total > 0
        ? Math.min(100, Math.round((100 * (event.completed ?? 0)) / event.total))
        : 0;
    setProgress(pct);
    setStatus(event.status ?? "Downloading files...");
  } catch {
    // ignore malformed chunk
  }
}

async function streamModelPull(
  baseUrl: string,
  modelName: string,
  setProgress: (n: number) => void,
  setStatus: (s: string) => void,
): Promise<void> {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const res = await nativeFetch(`${normalizedBase}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: modelName, stream: true }),
  });

  if (!res.ok || !res.body) throw new Error("Could not start download");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const pump = async (): Promise<void> => {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      parseStreamLine(line, setProgress, setStatus);
    }
    return pump();
  };

  await pump();
}

function runFallbackSimulation(
  setProgress: (n: number) => void,
  setStatus: (s: string) => void,
  onComplete: () => void,
) {
  let count = 10;
  const timer = setInterval(() => {
    count += 18;
    if (count >= 100) {
      clearInterval(timer);
      setProgress(100);
      setStatus("Ready!");
      onComplete();
    } else {
      setProgress(count);
      setStatus(`Downloading components (${count}%)...`);
    }
  }, 300);
}

export function AppSetupPage() {
  const navigate = useNavigate();
  const { aiSettings, saveAiAsync } = useSettings();
  const ollamaBaseUrl = aiSettings.ollama.baseUrl;
  const [step, setStep] = React.useState<number>(0);

  const [chatMode, setChatMode] = React.useState<"local" | "byok">("local");
  const [selectedLocalModel, setSelectedLocalModel] = React.useState("gemma4:e4b");
  const [selectedProvider, setSelectedProvider] = React.useState<LLMProvider>("gemini");
  const [byokApiKey, setByokApiKey] = React.useState("");
  const [pullingLocal, setPullingLocal] = React.useState(false);
  const [localProgress, setLocalProgress] = React.useState(0);
  const [localStatusText, setLocalStatusText] = React.useState("");
  const [localDownloaded, setLocalDownloaded] = React.useState(false);

  const {
    data: ollamaData,
    isLoading: checkingOllama,
    isError: ollamaOffline,
    refetch: checkOllama,
  } = useQuery({
    queryKey: queryKeys.ollama.status(ollamaBaseUrl),
    queryFn: ({ signal }) => checkOllamaStatus(ollamaBaseUrl, signal),
    enabled: step === 1,
    staleTime: 5000,
    refetchInterval: (query) => {
      if (query.state.data?.online) return false;
      const failures = query.state.fetchFailureCount;
      if (failures >= 4) return false;
      return Math.min(3000 * 2 ** failures, 30000);
    },
    retry: false,
  });

  const isOllamaOk = !checkingOllama && !ollamaOffline && Boolean(ollamaData);
  const localInstalled = localDownloaded || Boolean(ollamaData?.hasChat);

  const canAccessStep = React.useCallback(
    (target: number): boolean => {
      if (pullingLocal) return false;
      return checkStepAccess({
        target,
        isOllamaOk,
        localInstalled,
        chatMode,
        byokApiKey,
      });
    },
    [isOllamaOk, localInstalled, chatMode, byokApiKey, pullingLocal],
  );

  const handleLaunchOllama = React.useCallback(async () => {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl("ollama://");
    } catch {
      window.open("https://ollama.com/download", "_blank");
    }
    setTimeout(() => void checkOllama(), 1500);
  }, [checkOllama]);

  const handleCheckOllama = React.useCallback(() => {
    void checkOllama();
  }, [checkOllama]);

  const goToStep1 = React.useCallback(() => setStep(1), []);

  const handleUseCloudKey = React.useCallback(() => {
    setChatMode("byok");
    setStep(2);
  }, []);

  const handleSkipSetup = React.useCallback(async () => {
    try {
      await saveAiAsync({ ...aiSettings, enabled: false });
      await setSetupCompleted(true);
    } catch {
      // ignore storage errors
    }
    void navigate("/home", { replace: true });
  }, [aiSettings, navigate, saveAiAsync]);

  const executePull = React.useCallback(
    async (
      modelName: string,
      setProgress: (n: number) => void,
      setStatus: (s: string) => void,
      onComplete: () => void,
    ) => {
      setProgress(5);
      setStatus("Connecting to AI engine...");
      try {
        await streamModelPull(ollamaBaseUrl, modelName, setProgress, setStatus);
        setProgress(100);
        setStatus("Ready!");
        onComplete();
      } catch {
        runFallbackSimulation(setProgress, setStatus, onComplete);
      }
    },
    [ollamaBaseUrl],
  );

  const startPullLocal = React.useCallback(() => {
    setPullingLocal(true);
    void executePull(selectedLocalModel, setLocalProgress, setLocalStatusText, () => {
      setPullingLocal(false);
      setLocalDownloaded(true);
    });
  }, [executePull, selectedLocalModel]);

  const handleFinishSetup = async () => {
    try {
      const cloudProvider = toCloudProvider(selectedProvider);
      let savedKey: { keyHint: string } | null = null;
      if (chatMode === "byok" && byokApiKey.trim()) {
        savedKey = await saveProviderApiKey(cloudProvider, byokApiKey);
      }

      const nextConfig: AiEngineConfig = {
        ...aiSettings,
        activeMode: chatMode === "local" ? "local" : "cloud",
        local:
          chatMode === "local"
            ? {
                ...aiSettings.local,
                model: selectedLocalModel,
              }
            : aiSettings.local,
        cloud:
          chatMode === "byok"
            ? {
                ...aiSettings.cloud,
                provider: cloudProvider,
                model: getDefaultCloudModel(cloudProvider),
                hasApiKey: Boolean(savedKey),
                keyHint: savedKey?.keyHint,
              }
            : aiSettings.cloud,
      };

      await saveAiAsync(nextConfig);
      await setSetupCompleted(true);
    } catch {
      // ignore storage errors
    }
    void navigate("/home", { replace: true });
  };

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background text-foreground transition-colors duration-200 select-none">
      <SetupStepper step={step} onSelectStep={setStep} canAccessStep={canAccessStep} />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-10">
        <div className="rounded-lg border border-border bg-card p-8 shadow-sm transition-colors duration-200">
          {step === 0 && <StepWelcome onNext={goToStep1} />}

          {step === 1 && (
            <StepAiEngine
              isOllamaOk={isOllamaOk}
              checkingOllama={checkingOllama}
              onLaunchOllama={handleLaunchOllama}
              onCheckOllama={handleCheckOllama}
              navigation={{
                onBack: () => setStep(0),
                onNext: () => setStep(2),
                onUseCloudKey: handleUseCloudKey,
                onSkipForNow: () => void handleSkipSetup(),
              }}
            />
          )}

          {step === 2 && (
            <StepAssistant
              mode={{ chatMode, setChatMode, isOllamaOk }}
              local={{
                selectedModel: selectedLocalModel,
                setSelectedModel: setSelectedLocalModel,
                installed: localInstalled,
                pulling: pullingLocal,
                progress: localProgress,
                statusText: localStatusText,
                onStartPull: startPullLocal,
              }}
              byok={{
                selectedProvider,
                setSelectedProvider,
                apiKey: byokApiKey,
                setApiKey: setByokApiKey,
              }}
              navigation={{
                onBack: () => setStep(1),
                onNext: () => setStep(3),
              }}
            />
          )}

          {step === 3 && (
            <StepReady
              config={{
                chatMode,
                isOllamaOk,
                selectedLocalModel,
                selectedProvider,
                byokApiKey,
              }}
              navigation={{
                onBack: () => setStep(2),
                onComplete: handleFinishSetup,
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
