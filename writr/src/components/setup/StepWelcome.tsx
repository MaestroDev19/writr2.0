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
          <p className="text-sm text-muted-foreground">
            Your private, distraction-free writing space.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-canvas-soft p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="mb-1.5 font-medium text-foreground">Your words stay on your computer.</p>
        Unlike web tools, Writr keeps your drafts, notes, and characters private on your device. We
        use a private local engine so you can brainstorm, search, and edit without cloud
        subscriptions.
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 rounded-md border border-border p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <HardDrive className="size-4 text-primary" aria-hidden="true" />
            <span>1. Private AI engine</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Runs on your device to power search and creative suggestions.
          </p>
        </div>
        <div className="flex flex-col gap-1.5 rounded-md border border-border p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Bot className="size-4 text-primary" aria-hidden="true" />
            <span>2. Writing assistant</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Choose a free offline assistant or connect your own API key.
          </p>
        </div>
      </div>

      <div className="flex justify-end pt-3">
        <Button onClick={onNext} className="min-h-11 gap-2 rounded-md px-5 text-sm font-medium">
          Start setup
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
