import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  KeyRound,
  Laptop,
  RefreshCw,
} from "lucide-react";
import { useCallback } from "react";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { LLMProvider } from "@/types";
import { LOCAL_TIERS, PROVIDERS } from "./constants";
import { LocalTierCard, ProviderCard } from "./ModelCards";

export interface StepAssistantProps {
  mode: {
    chatMode: "local" | "byok";
    setChatMode: (mode: "local" | "byok") => void;
    isOllamaOk: boolean;
  };
  local: {
    selectedModel: string;
    setSelectedModel: (model: string) => void;
    installed: boolean;
    pulling: boolean;
    progress: number;
    statusText: string;
    onStartPull: () => void;
  };
  byok: {
    selectedProvider: LLMProvider;
    setSelectedProvider: (provider: LLMProvider) => void;
    apiKey: string;
    setApiKey: (key: string) => void;
  };
  navigation: {
    onBack: () => void;
    onNext: () => void;
  };
}

function canAdvanceAssistantStep(
  pullingLocal: boolean,
  chatMode: "local" | "byok",
  isOllamaOk: boolean,
  localInstalled: boolean,
  byokApiKey: string,
): boolean {
  if (pullingLocal) return false;
  if (chatMode === "local") return isOllamaOk && localInstalled;
  return byokApiKey.trim().length > 0;
}

export function StepAssistant({ mode, local, byok, navigation }: StepAssistantProps) {
  const { chatMode, setChatMode, isOllamaOk } = mode;
  const {
    selectedModel,
    setSelectedModel,
    installed: localInstalled,
    pulling: pullingLocal,
    progress: localProgress,
    statusText: localStatusText,
    onStartPull: startPullLocal,
  } = local;
  const {
    selectedProvider,
    setSelectedProvider,
    apiKey: byokApiKey,
    setApiKey: setByokApiKey,
  } = byok;

  const activeProvider = PROVIDERS.find((p) => p.id === selectedProvider);
  const canContinue = canAdvanceAssistantStep(
    pullingLocal,
    chatMode,
    isOllamaOk,
    localInstalled,
    byokApiKey,
  );

  const handleSelectLocalMode = useCallback(() => {
    if (!pullingLocal) setChatMode("local");
  }, [pullingLocal, setChatMode]);

  const handleSelectByokMode = useCallback(() => {
    if (!pullingLocal) setChatMode("byok");
  }, [pullingLocal, setChatMode]);

  const handleApiKeyChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setByokApiKey(e.target.value);
    },
    [setByokApiKey],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
          <Bot className="size-5" />
        </span>
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
            Writing assistant
          </h1>
          <p className="text-sm text-muted-foreground">
            Helps you draft, refine dialogue, and brainstorm scenes.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1 text-sm">
        <button
          type="button"
          disabled={pullingLocal}
          onClick={handleSelectLocalMode}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-md px-2 py-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            pullingLocal ? "opacity-50 cursor-not-allowed" : ""
          } ${
            chatMode === "local"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Laptop className="size-4 shrink-0" aria-hidden="true" />
          <span>Run offline</span>
        </button>
        <button
          type="button"
          disabled={pullingLocal}
          onClick={handleSelectByokMode}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-md px-2 py-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            pullingLocal ? "opacity-50 cursor-not-allowed" : ""
          } ${
            chatMode === "byok"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <KeyRound className="size-4 shrink-0" aria-hidden="true" />
          <span>Use cloud API key</span>
        </button>
      </div>

      {chatMode === "local" && (
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Runs 100% on your computer. No monthly fees, completely private. You can change models
            anytime in Settings.
          </p>

          {!isOllamaOk && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3.5 text-sm text-muted-foreground">
              Ollama is currently offline. Start Ollama on the previous step to download a local
              model, or switch to <strong className="text-foreground">Use cloud API key</strong>.
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {LOCAL_TIERS.map((tier) => (
              <LocalTierCard
                key={tier.name}
                tier={tier}
                isSelected={selectedModel === tier.name}
                disabled={pullingLocal}
                onSelect={setSelectedModel}
              />
            ))}
          </div>

          {!localInstalled ? (
            <div className="rounded-md border border-border/60 p-3 bg-muted/20 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Download {selectedModel}
                </span>
                <Button
                  size="sm"
                  type="button"
                  onClick={startPullLocal}
                  disabled={pullingLocal || !isOllamaOk}
                  className="min-h-9 gap-1.5 rounded-md text-xs shadow-xs"
                >
                  {pullingLocal ? (
                    <>
                      <RefreshCw className="size-3 animate-spin" />
                      <span>Downloading...</span>
                    </>
                  ) : (
                    <span>Download Model</span>
                  )}
                </Button>
              </div>
              {pullingLocal && (
                <div className="mt-2.5 flex flex-col gap-1">
                  <Progress value={localProgress} />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>{localStatusText}</span>
                    <span>{localProgress}%</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-400">
              <Check className="size-4" />
              <span>{selectedModel} is downloaded and ready to assist you.</span>
            </div>
          )}
        </div>
      )}

      {chatMode === "byok" && (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Prefer frontier cloud models? Connect your own provider key. Your key is encrypted on
            your machine and never leaves your computer.
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PROVIDERS.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                isSelected={selectedProvider === p.id}
                onSelect={setSelectedProvider}
              />
            ))}
          </div>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="apiKey" className="text-xs font-medium text-foreground">
              {activeProvider?.name} API Key
            </FieldLabel>
            <Input
              id="apiKey"
              type="password"
              placeholder={activeProvider?.keyPlaceholder}
              value={byokApiKey}
              onChange={handleApiKeyChange}
              className="min-h-10 rounded-md border-border bg-background/50 px-3 font-mono text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <FieldDescription className="text-xs text-muted-foreground">
              Keys are saved in local encrypted storage. No tracking.
            </FieldDescription>
          </Field>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border/50 pt-4">
        <Button
          variant="ghost"
          onClick={navigation.onBack}
          disabled={pullingLocal}
          className="min-h-11 gap-1.5 text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Button>
        <Button
          onClick={navigation.onNext}
          disabled={!canContinue}
          className="min-h-11 gap-2 rounded-md px-4 text-sm font-medium"
        >
          Review setup
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
