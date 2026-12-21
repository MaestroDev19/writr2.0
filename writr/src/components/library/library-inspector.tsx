import {
  ArrowLeftIcon,
  Maximize2Icon,
  Minimize2Icon,
  PanelRightCloseIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { countWords } from "@/lib/manuscript-store";
import { cn } from "@/lib/utils";
import {
  LIBRARY_ASSISTANT_STATUS_COPY,
  LIBRARY_CATEGORY_LABELS,
  type LibraryAssistantStatus,
  type LibraryEntry,
} from "@/types/library";

function getStatusIndicatorClass(status: LibraryAssistantStatus): string {
  if (status === "error") return "bg-destructive";
  if (status === "reading") return "bg-sticker-orange";
  return "bg-sticker-green";
}

export interface InspectorBodyProps {
  entry: LibraryEntry;
  onBackToSources: () => void;
  onCollapsePane: () => void;
}

export function LibraryInspectorPane({
  entry,
  onBackToSources,
  onCollapsePane,
}: InspectorBodyProps) {
  const [expanded, setExpanded] = useState(false);
  const statusCopy = LIBRARY_ASSISTANT_STATUS_COPY[entry.assistantStatus];
  const dotClass = getStatusIndicatorClass(entry.assistantStatus);
  const content = entry.content.trim();

  const handleExpand = useCallback(() => {
    setExpanded(true);
  }, []);

  const handleCloseAll = useCallback(() => {
    setExpanded(false);
    onBackToSources();
  }, [onBackToSources]);

  return (
    <>
      <div className="flex h-full w-full min-w-0 flex-col bg-canvas">
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBackToSources}
            className="relative h-8 gap-2 rounded-none px-2 text-xs font-medium text-muted-foreground after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground active:bg-foreground/[0.12]"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
            <span>Sources</span>
          </Button>

          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Expand reading view"
                    onClick={handleExpand}
                    className="relative size-8 rounded-none text-muted-foreground transition-colors duration-120 ease-out after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground active:bg-foreground/[0.12]"
                  />
                }
              >
                <Maximize2Icon className="size-3.5" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Expand Reading View</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Collapse panel"
                    onClick={onCollapsePane}
                    className="relative size-8 rounded-none text-muted-foreground transition-colors duration-120 ease-out after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground active:bg-foreground/[0.12]"
                  />
                }
              >
                <PanelRightCloseIcon className="size-4" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Collapse Panel</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Badge
                variant="outline"
                className="rounded-none border-border bg-canvas-soft text-[11px] font-medium tracking-[0.06em] uppercase"
              >
                {LIBRARY_CATEGORY_LABELS[entry.category]}
              </Badge>
              <span className="text-[11px] text-ink-faint tabular-nums">{entry.updatedAt}</span>
            </div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {entry.title}
            </h2>
            {entry.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-none border border-border bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <Separator className="bg-border/60" />

          <div className="flex items-start gap-2 rounded-none border border-border/60 bg-canvas-soft p-4">
            <SparklesIcon
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <span
                  className={cn("size-1.5 shrink-0 rounded-full", dotClass)}
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-foreground">{statusCopy.label}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {statusCopy.description}
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2">
            <span className="text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase">
              Notes
            </span>
            <div className="min-h-40 flex-1 rounded-none border border-border/60 bg-canvas-soft p-4 text-[13px] leading-relaxed text-foreground">
              {content ? (
                <p className="whitespace-pre-wrap">{content}</p>
              ) : (
                <p className="text-muted-foreground">No content available.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <LibraryReadingSheet
        open={expanded}
        entry={entry}
        onOpenChange={setExpanded}
        onCloseAll={handleCloseAll}
      />
    </>
  );
}

function formatReadingMeta(words: number): string | null {
  if (words <= 0) return null;
  const wordPart = `${words.toLocaleString()} ${words === 1 ? "word" : "words"}`;
  if (words < 250) return wordPart;
  const minutes = Math.max(1, Math.ceil(words / 220));
  return `${wordPart} · ${minutes} min read`;
}

export interface ReadingSheetProps {
  open: boolean;
  entry: LibraryEntry;
  entryIndex?: number;
  onOpenChange: (open: boolean) => void;
  onCloseAll: () => void;
}

const COMPACT_SHEET_CLASS =
  "flex max-h-[82dvh] w-full max-w-2xl flex-col gap-0 overflow-hidden rounded-none border border-foreground/12 bg-card p-6 shadow-none ring-0 sm:max-w-2xl lg:p-7";

const EXPANDED_SHEET_CLASS =
  "fixed! inset-x-0! top-(--titlebar-height)! bottom-0! start-0! flex h-[calc(100dvh-var(--titlebar-height))] max-h-none! w-screen max-w-none! translate-x-0! translate-y-0! flex-col gap-0 overflow-hidden rounded-none border-0 border-t border-foreground/12 bg-card p-0 shadow-none ring-0 sm:max-w-none!";

const HEADER_ICON_BTN_CLASS =
  "relative inline-flex size-8 shrink-0 items-center justify-center rounded-none text-muted-foreground transition-colors duration-120 after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none";

export function LibraryReadingSheet({
  open,
  entry,
  entryIndex,
  onOpenChange,
  onCloseAll,
}: ReadingSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const content = entry.content.trim();
  const categoryLabel = LIBRARY_CATEGORY_LABELS[entry.category];
  const eyebrow =
    entryIndex !== undefined
      ? `${String(entryIndex + 1).padStart(2, "0")} / ${categoryLabel}`
      : categoryLabel;
  const readingMeta = formatReadingMeta(countWords(content));

  const handleToggleExpand = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={expanded ? EXPANDED_SHEET_CLASS : COMPACT_SHEET_CLASS}
      >
        <DialogDescription className="sr-only">
          Reading view for {entry.title}. Press Escape to close.
        </DialogDescription>

        <div
          className={
            expanded
              ? "mx-auto flex min-h-0 w-full max-w-[68ch] flex-1 flex-col px-6 py-6 lg:px-8 lg:py-8"
              : "flex min-h-0 flex-1 flex-col"
          }
        >
          <div className="flex items-start justify-between gap-4 pb-5">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[10px] font-medium tracking-[0.08em] text-foreground uppercase tabular-nums select-none">
                {eyebrow}
              </span>
              <DialogTitle
                className={cn(
                  "leading-tight font-normal tracking-tight text-foreground",
                  expanded ? "text-[26px]" : "text-[22px]",
                )}
              >
                {entry.title}
              </DialogTitle>
            </div>

            <div className="-me-1 -mt-1 flex shrink-0 items-center gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={handleToggleExpand}
                      aria-label={expanded ? "Collapse reader" : "Expand reader"}
                      aria-pressed={expanded}
                      className={HEADER_ICON_BTN_CLASS}
                    />
                  }
                >
                  {expanded ? (
                    <Minimize2Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <Maximize2Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  )}
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {expanded ? "Compact modal" : "Expand reader"}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={onCloseAll}
                      aria-label="Close document"
                      className={HEADER_ICON_BTN_CLASS}
                    />
                  }
                >
                  <XIcon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent side="bottom">Close</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <Separator className="bg-foreground/12" />

          <div className={cn("min-h-0 flex-1 overflow-y-auto", expanded ? "py-6" : "py-5")}>
            <div
              className={cn(
                "text-foreground/85",
                expanded ? "text-[15px] leading-[1.8]" : "text-[14px] leading-7",
              )}
            >
              {content ? (
                <p className="whitespace-pre-wrap">{content}</p>
              ) : (
                <p className="text-muted-foreground">No content available.</p>
              )}
            </div>

            {entry.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-1.5">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-none border border-foreground/10 bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <Separator className="bg-foreground/12" />

          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-normal tracking-[0.06em] text-muted-foreground uppercase tabular-nums">
              <span>Updated {entry.updatedAt}</span>
              {readingMeta && (
                <>
                  <span aria-hidden="true" className="text-foreground/25">
                    ·
                  </span>
                  <span>{readingMeta}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onCloseAll}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-none px-1 text-[11px] font-normal tracking-[0.06em] text-muted-foreground uppercase transition-colors duration-120 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
            >
              <span className="text-foreground/35">[</span>
              <span>Close</span>
              <span className="text-foreground/35">]</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
