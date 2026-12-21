import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  HardDrive,
  Play,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface StepAiEngineProps {
  isOllamaOk: boolean;
  checkingOllama: boolean;
  onLaunchOllama: () => void;
  onCheckOllama: () => void;
  navigation: {
    onBack: () => void;
    onNext: () => void;
  };
}

function EngineStatusBadge({ isOk, isChecking }: { isOk: boolean; isChecking: boolean }) {
  if (isOk) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-none border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="size-3" /> Running and ready
      </span>
    );
  }

  if (isChecking) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-none border border-border bg-muted px-2.5 py-0.5 text-[11px] text-muted-foreground">
        <RefreshCw className="size-3 animate-spin" /> Looking for engine...
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-none border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
      Not open yet
    </span>
  );
}

export function StepAiEngine({
  isOllamaOk,
  checkingOllama,
  onLaunchOllama,
  onCheckOllama,
  navigation,
}: StepAiEngineProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <HardDrive className="size-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
              Private AI Engine
            </h2>
            <p className="text-xs text-muted-foreground">Powered by Ollama (free & local).</p>
          </div>
        </div>

        <div>
          <EngineStatusBadge isOk={isOllamaOk} isChecking={checkingOllama} />
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Ollama is the background program that lets your computer run AI models safely without
        internet connection.
      </p>

      {!isOllamaOk ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-xs leading-relaxed">
          <div className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
            <AlertCircle className="size-4 shrink-0" />
            <span>Ollama needs to be open to continue</span>
          </div>
          <p className="mt-1 text-muted-foreground">
            If Ollama is already installed on your computer, click <strong>Open Ollama</strong>. If
            you don't have it yet, install it with one click.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button
              type="button"
              size="sm"
              onClick={onLaunchOllama}
              className="h-8 gap-1.5 text-xs rounded-md shadow-xs"
            >
              <Play className="size-3 fill-current" /> Open Ollama
            </Button>
            <a
              href="https://ollama.com/download"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              Install Ollama (Free)
              <ExternalLink className="size-3 text-muted-foreground" />
            </a>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCheckOllama}
              className="h-8 gap-1 text-xs text-muted-foreground"
            >
              <RefreshCw className="size-3" /> Check Again
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground/80">
            Tip: Writr automatically checks for Ollama every 2 seconds.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>AI Engine is active. You can now choose your writing assistant.</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-border/50">
        <Button variant="ghost" onClick={navigation.onBack} className="gap-1.5 text-xs">
          <ArrowLeft className="size-3.5" /> Back
        </Button>
        <Button
          onClick={navigation.onNext}
          disabled={!isOllamaOk}
          className="gap-2 h-9 rounded-md text-xs font-medium"
        >
          Next: Choose Assistant
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
