import { Check } from "lucide-react";
import { useCallback } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SETUP_STEPS } from "./constants";

interface StepButtonProps {
  stepInfo: (typeof SETUP_STEPS)[number];
  index: number;
  currentStep: number;
  accessible: boolean;
  onSelectStep: (idx: number) => void;
}

function stepStateClass(isCurrent: boolean, isDone: boolean, accessible: boolean): string {
  if (isCurrent) {
    return "bg-primary font-medium text-primary-foreground shadow-xs cursor-default";
  }
  if (isDone) {
    return "text-foreground font-normal hover:bg-muted cursor-pointer";
  }
  if (accessible) {
    return "text-foreground/80 hover:bg-muted hover:text-foreground cursor-pointer";
  }
  return "text-muted-foreground cursor-not-allowed";
}

function StepButton({
  stepInfo,
  index,
  currentStep,
  accessible,
  onSelectStep,
}: StepButtonProps) {
  const isDone = currentStep > index;
  const isCurrent = currentStep === index;
  const Icon = stepInfo.icon;
  const handleClick = useCallback(() => {
    if (accessible) onSelectStep(index);
  }, [accessible, index, onSelectStep]);

  return (
    <button
      type="button"
      disabled={!accessible}
      aria-current={isCurrent ? "step" : undefined}
      onClick={handleClick}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft sm:min-h-10 sm:gap-2 sm:px-3 ${stepStateClass(isCurrent, isDone, accessible)}`}
    >
      {isDone ? (
        <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{stepInfo.title}</span>
    </button>
  );
}

interface SetupStepperProps {
  step: number;
  onSelectStep: (step: number) => void;
  canAccessStep: (target: number) => boolean;
}

export function SetupStepper({ step, onSelectStep, canAccessStep }: SetupStepperProps) {
  return (
    <>
      <header
        data-tauri-drag-region
        className="flex h-(--titlebar-height) w-full shrink-0 items-center justify-between border-b border-border bg-canvas ps-4 pe-[calc(var(--spacing)*4+var(--window-controls-inset-end))]"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-4 items-center justify-center rounded-xs bg-foreground text-[10px] font-bold text-background">
            W
          </span>
          <span className="font-mono text-xs font-medium tracking-tight text-foreground">
            Writr setup
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <ThemeToggle />
        </div>
      </header>

      <nav
        aria-label="Setup steps"
        className="flex w-full border-b border-border bg-canvas-soft px-3 py-2 sm:px-6"
      >
        <div className="no-scrollbar mx-auto flex w-full max-w-3xl items-center justify-between gap-1 overflow-x-auto sm:gap-2">
          {SETUP_STEPS.map((s, idx) => (
            <StepButton
              key={s.title}
              stepInfo={s}
              index={idx}
              currentStep={step}
              accessible={canAccessStep(idx)}
              onSelectStep={onSelectStep}
            />
          ))}
        </div>
      </nav>
    </>
  );
}
