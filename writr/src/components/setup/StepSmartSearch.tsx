import { ArrowLeft, ArrowRight, Check, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface StepSmartSearchProps {
  embedInstalled: boolean;
  pullState: {
    pulling: boolean;
    progress: number;
    statusText: string;
  };
  onStartPullEmbed: () => void;
  navigation: {
    onBack: () => void;
    onNext: () => void;
  };
}

export function StepSmartSearch({
  embedInstalled,
  pullState,
  onStartPullEmbed,
  navigation,
}: StepSmartSearchProps) {
  const { pulling, progress, statusText } = pullState;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
          <Sparkles className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-lg font-bold tracking-tight text-foreground">
            Enable Smart Search
          </h2>
          <p className="text-xs text-muted-foreground">
            Understands the meaning of your notes and scenes.
          </p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Smart Search reads your manuscript and notes to find connections, characters, and plot
        points — even when you don't remember the exact words you used.
      </p>

      <div className="rounded-lg border border-border/70 p-4 dark:border-white/10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-foreground">Smart Search Model</p>
            <p className="text-[11px] text-muted-foreground">
              nomic-embed-text · Quick one-time setup (~270 MB)
            </p>
          </div>
          {embedInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="size-3.5" /> Ready
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={onStartPullEmbed}
              disabled={pulling}
              className="h-8 gap-1.5 text-xs rounded-md shadow-xs"
            >
              {pulling ? (
                <>
                  <RefreshCw className="size-3 animate-spin" /> Downloading...
                </>
              ) : (
                "Download Smart Search Model"
              )}
            </Button>
          )}
        </div>

        {pulling && (
          <div className="mt-3 flex flex-col gap-1.5">
            <Progress value={progress} />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>{statusText}</span>
              <span className="font-mono">{progress}%</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-border/50">
        <Button
          variant="ghost"
          onClick={navigation.onBack}
          disabled={pulling}
          className="gap-1.5 text-xs"
        >
          <ArrowLeft className="size-3.5" /> Back
        </Button>
        <Button
          onClick={navigation.onNext}
          disabled={!embedInstalled || pulling}
          className="gap-2 h-9 rounded-md text-xs font-medium"
        >
          Next: Choose Assistant
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
