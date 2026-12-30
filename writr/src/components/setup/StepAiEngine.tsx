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
    onUseCloudKey: () => void;
    onSkipForNow: () => void;
  };
}

function EngineStatusBadge({ isOk, isChecking }: { isOk: boolean; isChecking: boolean }) {
  if (isOk) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="size-3" /> Running and ready
      </span>
    );
  }

  if (isChecking) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] text-muted-foreground">
        <RefreshCw className="size-3 animate-spin" /> Looking for engine...
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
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
            <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
              Private AI engine
            </h1>
            <p className="text-sm text-muted-foreground">Powered by Ollama (free &amp; local).</p>
          </div>
        </div>

        <div>
          <EngineStatusBadge isOk={isOllamaOk} isChecking={checkingOllama} />
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        Ollama is the background program that lets your computer run AI models safely without an
        internet connection. You can also skip this step or connect a cloud API key instead.
      </p>

      {!isOllamaOk ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-relaxed">
          <div className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>Ollama is not running yet</span>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            If Ollama is already installed on your computer, click <strong>Open Ollama</strong>. If
            you prefer a cloud provider or want to write without AI, choose an option below.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button
              type="button"
              onClick={onLaunchOllama}
              className="min-h-10 gap-1.5 rounded-md px-3.5 text-sm shadow-xs"
            >
              <Play className="size-3.5 fill-current" aria-hidden="true" /> Open Ollama
            </Button>
            <a
              href="https://ollama.com/download"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Install Ollama (Free)
              <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </a>
            <Button
              type="button"
              variant="ghost"
              onClick={onCheckOllama}
              className="min-h-10 gap-1.5 px-3 text-sm text-muted-foreground"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" /> Check again
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Writr checks automatically while you open Ollama, or click Check again anytime.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>AI engine is active. You can now choose your writing assistant.</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-4">
        <Button variant="ghost" onClick={navigation.onBack} className="min-h-11 gap-1.5 text-sm">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {!isOllamaOk && (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={navigation.onSkipForNow}
                className="min-h-11 px-3 text-sm text-muted-foreground hover:text-foreground"
              >
                Skip for now
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={navigation.onUseCloudKey}
                className="min-h-11 rounded-md px-4 text-sm font-medium"
              >
                Use cloud API key
              </Button>
            </>
          )}
          <Button
            onClick={navigation.onNext}
            disabled={!isOllamaOk}
            className="min-h-11 gap-2 rounded-md px-4 text-sm font-medium"
          >
            Next: Choose assistant
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
