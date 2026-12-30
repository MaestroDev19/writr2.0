import { ArrowRightIcon, PlusIcon, UploadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { HomeContinueTarget } from "@/lib/home-overview";

export interface ContinueWritingHeroProps {
  readonly target: HomeContinueTarget;
  readonly onContinue: () => void;
  readonly onOpenLibrary: () => void;
}

export function ContinueWritingHero({
  target,
  onContinue,
  onOpenLibrary,
}: ContinueWritingHeroProps) {
  const displayExcerpt = target.hasExcerpt ? `“${target.excerpt}”` : target.excerpt;

  return (
    <section
      aria-label="Continue writing"
      className="flex flex-col gap-5 rounded-xl border border-foreground/12 bg-canvas-soft p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-2.5">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
          Continue writing
        </span>
        <h2 className="min-w-0 text-[24px] leading-snug font-normal tracking-tight wrap-break-word text-foreground sm:text-[28px]">
          {target.heading}
        </h2>
        <p className="line-clamp-2 max-w-[60ch] text-[14px] leading-6 text-ink-secondary">
          {displayExcerpt}
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <span className="text-[12px] leading-none font-normal text-muted-foreground tabular-nums">
          {target.updatedLabel}
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={onContinue}
            className="h-11 min-w-36 rounded-md px-5 text-[13px] font-medium shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft"
          >
            <span>Continue</span>
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onOpenLibrary}
            className="h-11 rounded-md border-foreground/15 bg-card px-5 text-[13px] font-medium text-foreground shadow-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft"
          >
            <span>Open Library</span>
          </Button>
        </div>
      </div>
    </section>
  );
}

export interface FirstRunHeroProps {
  readonly onCreateProject: () => void;
  readonly onImportDraft: () => void;
}

export function FirstRunHero({ onCreateProject, onImportDraft }: FirstRunHeroProps) {
  return (
    <section
      aria-label="Start your first book"
      className="flex flex-col gap-5 rounded-xl border border-foreground/12 bg-canvas-soft p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-2.5">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-muted-foreground uppercase">
          First manuscript
        </span>
        <h2 className="min-w-0 text-[24px] leading-snug font-normal tracking-tight wrap-break-word text-foreground sm:text-[28px]">
          Start a new book, or bring an existing draft
        </h2>
        <p className="max-w-[60ch] text-[14px] leading-6 text-ink-secondary">
          Name your first project to open Chapter 1 in a clean writing canvas, or import a .docx,
          .md, or .txt manuscript directly from your computer.
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <span className="text-[12px] leading-none font-normal text-muted-foreground">
          Local-first workspace
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={onCreateProject}
            className="h-11 min-w-40 rounded-md px-5 text-[13px] font-medium shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft"
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            <span>Create first book</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onImportDraft}
            className="h-11 rounded-md border-foreground/15 bg-card px-5 text-[13px] font-medium text-foreground shadow-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft"
          >
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            <span>Import draft</span>
          </Button>
        </div>
      </div>
    </section>
  );
}
