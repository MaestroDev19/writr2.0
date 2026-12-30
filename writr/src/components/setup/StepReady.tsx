import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import type { LLMProvider } from "@/types";
import { PROVIDERS } from "./constants";

export interface StepReadyProps {
  config: {
    chatMode: "local" | "byok";
    isOllamaOk: boolean;
    selectedLocalModel: string;
    selectedProvider: LLMProvider;
    byokApiKey: string;
  };
  navigation: {
    onBack: () => void;
    onComplete: () => Promise<void>;
  };
}

export function StepReady({ config, navigation }: StepReadyProps) {
  const { chatMode, isOllamaOk, selectedLocalModel, selectedProvider } = config;
  const providerName = PROVIDERS.find((p) => p.id === selectedProvider)?.name;
  const handleComplete = useCallback(() => {
    void navigation.onComplete();
  }, [navigation]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
            You&apos;re all set!
          </h1>
          <p className="text-sm text-muted-foreground">Your private writing studio is ready.</p>
        </div>
      </div>

      <div className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Private AI engine</span>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {isOllamaOk ? "Active (Local)" : "Skipped (Cloud mode)"}
          </span>
        </div>
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Writing assistant</span>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {chatMode === "local" ? selectedLocalModel : `${providerName ?? "Cloud"} (API key)`}
          </span>
        </div>
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Local storage</span>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Encrypted SQLite on disk
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/50 pt-4">
        <Button variant="ghost" onClick={navigation.onBack} className="min-h-11 gap-1.5 text-sm">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Button>
        <Button
          onClick={handleComplete}
          className="min-h-11 gap-2 rounded-md px-5 text-sm font-medium shadow-xs"
        >
          Start writing
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
