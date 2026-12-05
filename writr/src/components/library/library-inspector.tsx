import { Maximize2Icon, Minimize2Icon, SparklesIcon, XIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { useCallback, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DESKTOP_SIDEBAR_SPRING, DESKTOP_VIEW_TRANSITION, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  LIBRARY_ASSISTANT_STATUS_COPY,
  LIBRARY_CATEGORY_LABELS,
  type LibraryAssistantStatus,
  type LibraryEntry,
} from "@/types/library";

const INSPECTOR_WIDTH = 320;

function getStatusIndicatorClass(status: LibraryAssistantStatus): string {
  if (status === "error") return "bg-destructive";
  if (status === "reading") return "bg-sticker-orange";
  return "bg-sticker-green";
}

export interface LibraryInspectorProps {
  entry: LibraryEntry | null;
  onClose: () => void;
}

interface InspectorBodyProps {
  entry: LibraryEntry;
  onExpand: () => void;
  onClose: () => void;
}

function InspectorBody({ entry, onExpand, onClose }: InspectorBodyProps) {
  const statusCopy = LIBRARY_ASSISTANT_STATUS_COPY[entry.assistantStatus];
  const dotClass = getStatusIndicatorClass(entry.assistantStatus);
  const content = entry.content.trim();

  return (
    <div className="flex h-full flex-col border-s border-border bg-canvas">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3.5">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground select-none">
          Inspector
        </span>
        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Expand reading view"
            title="Expand reading view"
            onClick={onExpand}
            className="size-7 rounded-[6px] text-muted-foreground transition-colors duration-120 ease-out hover:text-foreground"
          >
            <Maximize2Icon className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close inspector"
            onClick={onClose}
            className="size-7 rounded-[6px] text-muted-foreground transition-colors duration-120 ease-out hover:text-foreground"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="bg-canvas-soft text-[11px] font-medium">
              {LIBRARY_CATEGORY_LABELS[entry.category]}
            </Badge>
            <span className="text-[11px] text-ink-faint tabular-nums">{entry.updatedAt}</span>
          </div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">{entry.title}</h2>
          {entry.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <Separator />

        <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas-soft p-3">
          <SparklesIcon
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <span className={cn("size-2 shrink-0 rounded-full", dotClass)} aria-hidden="true" />
              <span className="text-xs font-semibold text-foreground">{statusCopy.label}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {statusCopy.description}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Notes</span>
          <div className="min-h-40 flex-1 rounded-[6px] border border-border bg-canvas-soft p-3 text-xs leading-relaxed text-foreground">
            {content ? (
              <p className="whitespace-pre-wrap">{content}</p>
            ) : (
              <p className="text-muted-foreground">No content available.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReadingSheetProps {
  entry: LibraryEntry;
  onCollapse: () => void;
  onClose: () => void;
}

function LibraryReadingSheet({ entry, onCollapse, onClose }: ReadingSheetProps) {
  const reduceMotion = useReducedMotion();
  const statusCopy = LIBRARY_ASSISTANT_STATUS_COPY[entry.assistantStatus];
  const dotClass = getStatusIndicatorClass(entry.assistantStatus);
  const content = entry.content.trim();

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape") {
        onCollapse();
      }
    },
    [onCollapse],
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Reading view: ${entry.title}`}
      onKeyDown={handleKeyDown}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_VIEW_TRANSITION}
      className="fixed inset-0 z-40 flex flex-col bg-canvas-soft"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-canvas px-5">
        <div className="flex items-center gap-2.5">
          <Badge variant="outline" className="bg-canvas-soft text-[11px] font-medium">
            {LIBRARY_CATEGORY_LABELS[entry.category]}
          </Badge>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={cn("size-2 rounded-full", dotClass)} aria-hidden="true" />
            <span>{statusCopy.label}</span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Collapse reading view"
            title="Back to library grid (Esc)"
            onClick={onCollapse}
            className="size-8 rounded-[6px] text-muted-foreground hover:text-foreground"
          >
            <Minimize2Icon className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close document"
            onClick={onClose}
            className="size-8 rounded-[6px] text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-10 lg:px-10 lg:py-14">
        <div className="mx-auto flex w-full max-w-[68ch] flex-col gap-5 rounded-xl border border-border bg-card p-8 shadow-sm lg:p-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{entry.title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
              <span className="tabular-nums">Updated {entry.updatedAt}</span>
              {entry.tags.map((tag) => (
                <span key={tag} className="rounded-sm bg-muted px-1.5 py-0.5 text-muted-foreground">
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          <Separator />

          <div className="min-h-[52vh] text-[15px] leading-7 text-foreground">
            {content ? (
              <p className="whitespace-pre-wrap">{content}</p>
            ) : (
              <p className="text-muted-foreground">No content available.</p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface InspectorSessionProps {
  entry: LibraryEntry;
  onClose: () => void;
}

function InspectorSession({ entry, onClose }: InspectorSessionProps) {
  const reduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);

  const layoutTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_SIDEBAR_SPRING;

  const handleExpand = useCallback(() => {
    setExpanded(true);
  }, []);

  const handleCollapse = useCallback(() => {
    setExpanded(false);
  }, []);

  const handleCloseAll = useCallback(() => {
    setExpanded(false);
    onClose();
  }, [onClose]);

  return (
    <>
      <motion.aside
        aria-label="Document inspector"
        initial={reduceMotion ? false : { width: 0 }}
        animate={{ width: INSPECTOR_WIDTH }}
        transition={layoutTransition}
        className="hidden h-full shrink-0 overflow-hidden will-change-[width] lg:block"
      >
        <motion.div
          style={{ width: INSPECTOR_WIDTH }}
          initial={reduceMotion ? false : { opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={layoutTransition}
          className="h-full shrink-0 will-change-transform"
        >
          <InspectorBody entry={entry} onExpand={handleExpand} onClose={handleCloseAll} />
        </motion.div>
      </motion.aside>

      {!expanded && (
        <div className="fixed inset-0 z-30 flex justify-end lg:hidden">
          <button
            type="button"
            aria-label="Close inspector backdrop"
            onClick={handleCloseAll}
            className="flex-1 bg-foreground/15 backdrop-blur-[1px]"
          />
          <motion.aside
            aria-label="Document inspector"
            initial={reduceMotion ? false : { x: INSPECTOR_WIDTH }}
            animate={{ x: 0 }}
            transition={layoutTransition}
            style={{ width: INSPECTOR_WIDTH }}
            className="h-full max-w-[90vw] shadow-lg"
          >
            <InspectorBody entry={entry} onExpand={handleExpand} onClose={handleCloseAll} />
          </motion.aside>
        </div>
      )}

      {expanded && (
        <LibraryReadingSheet entry={entry} onCollapse={handleCollapse} onClose={handleCloseAll} />
      )}
    </>
  );
}

export function LibraryInspector({ entry, onClose }: LibraryInspectorProps) {
  if (!entry) return null;
  return <InspectorSession key={entry.id} entry={entry} onClose={onClose} />;
}
