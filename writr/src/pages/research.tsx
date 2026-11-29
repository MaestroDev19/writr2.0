import { CompassIcon } from "lucide-react";

export default function ResearchPage() {
  return (
    <section
      aria-label="Research"
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-canvas-soft text-muted-foreground">
          <CompassIcon className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-0.5">
          <h1 className="type-title text-foreground">Research</h1>
          <p className="text-xs text-muted-foreground">
            Saved citations, web research notes, and historical references live here.
          </p>
        </div>
      </div>
    </section>
  );
}
