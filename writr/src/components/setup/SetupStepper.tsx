import { Check } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SETUP_STEPS } from "./constants";

interface StepButtonProps {
  stepInfo: (typeof SETUP_STEPS)[number];
  index: number;
  currentStep: number;
  accessible: boolean;
  onSelectStep: (idx: number) => void;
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
  const handleClick = () => {
    if (accessible) onSelectStep(index);
  };

  return (
    <button
      type="button"
      disabled={!accessible}
      onClick={handleClick}
      className={`flex items-center gap-2 rounded-md px-2.5 py-1 text-xs transition-colors ${
        isCurrent
          ? "bg-primary font-medium text-primary-foreground shadow-xs cursor-default"
          : isDone
            ? "text-foreground font-normal hover:bg-muted cursor-pointer"
            : accessible
              ? "text-muted-foreground hover:text-foreground cursor-pointer"
              : "text-muted-foreground/40 cursor-not-allowed opacity-50"
      }`}
    >
      {isDone ? (
        <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Icon className="size-3.5" />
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
        className="flex h-(--titlebar-height) w-full shrink-0 items-center justify-between border-b border-border/50 bg-white/70 ps-4 pe-[calc(var(--spacing)*4+var(--window-controls-inset-end))] backdrop-blur-sm dark:border-white/5 dark:bg-[#202020]/70"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-4 items-center justify-center rounded-xs bg-foreground text-[10px] font-bold text-background">
            W
          </span>
          <span className="font-mono text-xs font-medium tracking-tight">Writr Setup</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <ThemeToggle />
        </div>
      </header>

      <div className="flex w-full border-b border-border/50 bg-white/40 px-6 py-2.5 dark:bg-[#222222]/40 dark:border-white/5">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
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
      </div>
    </>
  );
}
