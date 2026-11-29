import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LLMProvider } from "@/types";
import { PROVIDERS } from "./constants";

export interface StepReadyProps {
  config: {
    chatMode: "local" | "byok";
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
  const { chatMode, selectedLocalModel, selectedProvider } = config;
  const providerName = PROVIDERS.find((p) => p.id === selectedProvider)?.name;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
            You're All Set!
          </h2>
          <p className="text-xs text-muted-foreground">Your private writing studio is ready.</p>
        </div>
      </div>

      <div className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/70 text-xs dark:border-white/10 dark:divide-white/10">
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Private AI Engine</span>
          </div>
          <span className="font-mono text-muted-foreground text-[11px]">Active (Local)</span>
        </div>
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Smart Search</span>
          </div>
          <span className="font-mono text-muted-foreground text-[11px]">nomic-embed-text</span>
        </div>
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Writing Assistant</span>
          </div>
          <span className="font-mono text-muted-foreground text-[11px]">
            {chatMode === "local" ? selectedLocalModel : `${providerName} (BYOK)`}
          </span>
        </div>
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span>Local Storage</span>
          </div>
          <span className="font-mono text-muted-foreground text-[11px]">
            Encrypted SQLite on Disk
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-border/50">
        <Button variant="ghost" onClick={navigation.onBack} className="gap-1.5 text-xs">
          <ArrowLeft className="size-3.5" /> Back
        </Button>
        <Button
          onClick={() => void navigation.onComplete()}
          className="gap-2 h-9 rounded-md text-xs font-medium shadow-xs"
        >
          Start Writing
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
