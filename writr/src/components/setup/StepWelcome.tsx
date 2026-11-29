import { ArrowRight, BookOpen, Bot, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StepWelcomeProps {
  onNext: () => void;
}

export function StepWelcome({ onNext }: StepWelcomeProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <BookOpen className="size-5" />
        </span>
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
            Welcome to Writr
          </h1>
          <p className="text-xs text-muted-foreground">
            Your private, distraction-free writing space.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border/60 bg-[#f9f8f7] p-4 text-xs leading-relaxed text-muted-foreground dark:bg-[#1a1a1a] dark:border-white/5">
        <p className="mb-1.5 font-medium text-foreground">Your words stay on your computer.</p>
        Unlike web tools, Writr keeps your drafts, notes, and characters private on your device. We
        use a private local engine so you can brainstorm, search, and edit without cloud
        subscriptions.
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 rounded-md border border-border/60 p-3.5 dark:border-white/5">
          <div className="flex items-center gap-2 font-medium text-xs text-foreground">
            <HardDrive className="size-4 text-primary" />
            <span>1. Private AI Engine</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-normal">
            Runs on your device to power search and creative suggestions.
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-md border border-border/60 p-3.5 dark:border-white/5">
          <div className="flex items-center gap-2 font-medium text-xs text-foreground">
            <Bot className="size-4 text-primary" />
            <span>2. Writing Assistant</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-normal">
            Choose a free offline assistant or connect your own API key.
          </p>
        </div>
      </div>

      <div className="flex justify-end pt-3">
        <Button onClick={onNext} className="gap-2 h-9 rounded-md text-xs font-medium">
          Start Setup
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
