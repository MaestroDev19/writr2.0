import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  KeyRound,
  Laptop,
  RefreshCw,
} from "lucide-react";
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

export function StepAssistant({ mode, local, byok, navigation }: StepAssistantProps) {
  const { chatMode, setChatMode } = mode;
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

  const handleSelectLocalMode = () => {
    if (!pullingLocal) setChatMode("local");
  };

  const handleSelectByokMode = () => {
    if (!pullingLocal) setChatMode("byok");
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setByokApiKey(e.target.value);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
          <Bot className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
            Writing Assistant
          </h2>
          <p className="text-xs text-muted-foreground">
            Helps you draft, refine dialogue, and brainstorm scenes.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 rounded-lg border border-border/80 bg-muted/40 p-1 text-xs dark:border-white/5">
        <button
          type="button"
          disabled={pullingLocal}
          onClick={handleSelectLocalMode}
          className={`flex items-center justify-center gap-2 rounded-md py-2 font-medium transition-colors ${
            pullingLocal ? "opacity-50 cursor-not-allowed" : ""
          } ${
            chatMode === "local"
              ? "bg-white text-foreground shadow-xs dark:bg-[#282828]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Laptop className="size-3.5" />
          <span>Run Offline (Free & Private)</span>
        </button>
        <button
          type="button"
          disabled={pullingLocal}
          onClick={handleSelectByokMode}
          className={`flex items-center justify-center gap-2 rounded-md py-2 font-medium transition-colors ${
            pullingLocal ? "opacity-50 cursor-not-allowed" : ""
          } ${
            chatMode === "byok"
              ? "bg-white text-foreground shadow-xs dark:bg-[#282828]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <KeyRound className="size-3.5" />
          <span>Use Cloud AI (Personal Key)</span>
        </button>
      </div>

      {chatMode === "local" && (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Runs 100% on your laptop. No monthly fees, completely private. You can change models
            anytime in Settings.
          </p>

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
                  disabled={pullingLocal}
                  className="h-7 text-xs rounded-md shadow-xs gap-1.5"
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
              className="h-9 rounded-md border-border/80 bg-background/50 px-3 font-mono text-xs placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
            />
            <FieldDescription className="text-[11px] text-muted-foreground">
              Keys are saved in local encrypted storage. No tracking.
            </FieldDescription>
          </Field>
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-border/50">
        <Button
          variant="ghost"
          onClick={navigation.onBack}
          disabled={pullingLocal}
          className="gap-1.5 text-xs"
        >
          <ArrowLeft className="size-3.5" /> Back
        </Button>
        <Button
          onClick={navigation.onNext}
          disabled={
            pullingLocal ||
            (chatMode === "local" && !localInstalled) ||
            (chatMode === "byok" && !byokApiKey.trim())
          }
          className="gap-2 h-9 rounded-md text-xs font-medium"
        >
          Review Setup
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
