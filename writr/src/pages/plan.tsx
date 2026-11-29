import { GitBranchIcon } from "lucide-react";

export function PlanPage() {
  return (
    <section
      aria-label="Plan"
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas-soft text-muted-foreground">
          <GitBranchIcon className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h1 className="type-title text-foreground">Plan</h1>
          <p className="text-xs text-muted-foreground">
            Manage your story outlines, beat sheets, and chapter pacing.
          </p>
        </div>
      </div>
    </section>
  );
}
