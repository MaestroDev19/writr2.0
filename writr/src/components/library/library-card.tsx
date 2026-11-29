import { useCallback } from "react";

import { cn } from "@/lib/utils";
import {
  LIBRARY_ASSISTANT_STATUS_COPY,
  LIBRARY_CATEGORY_LABELS,
  type LibraryAssistantStatus,
  type LibraryEntry,
} from "@/types/library";

function getStatusDotClass(status: LibraryAssistantStatus): string {
  if (status === "error") return "bg-destructive";
  if (status === "reading") return "bg-sticker-orange";
  return "bg-sticker-green";
}

function getStatusTitle(status: LibraryAssistantStatus): string {
  return `${LIBRARY_ASSISTANT_STATUS_COPY[status].label} — ${LIBRARY_ASSISTANT_STATUS_COPY[status].description}`;
}

export interface LibraryItemProps {
  entry: LibraryEntry;
  selected: boolean;
  dimmed: boolean;
  onSelect: (id: string) => void;
}

export function LibraryCardItem({ entry, selected, dimmed, onSelect }: LibraryItemProps) {
  const statusTitle = getStatusTitle(entry.assistantStatus);
  const dotClass = getStatusDotClass(entry.assistantStatus);

  const handleClick = useCallback(() => {
    onSelect(entry.id);
  }, [entry.id, onSelect]);

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={handleClick}
      className={cn(
        "group flex min-h-40 w-full flex-col justify-between rounded-lg border bg-card p-5 text-left shadow-sm transition-[opacity,border-color,background-color] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary/60 bg-card ring-1 ring-primary/20"
          : "border-border hover:border-foreground/20",
        dimmed && "opacity-55 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-border bg-canvas-soft px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {LIBRARY_CATEGORY_LABELS[entry.category]}
          </span>
          <span title={statusTitle} className="inline-flex items-center">
            <span className="sr-only">{statusTitle}</span>
            <span className={cn("size-1.5 rounded-full", dotClass)} aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="line-clamp-1 text-[15px] font-semibold tracking-tight text-card-foreground">
            {entry.title}
          </h2>
          <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {entry.excerpt}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-ink-faint">
        <span className="truncate">
          {entry.tags
            .slice(0, 2)
            .map((tag) => `#${tag}`)
            .join("  ")}
        </span>
        <span className="shrink-0 tabular-nums">{entry.updatedAt}</span>
      </div>
    </button>
  );
}

export function LibraryListRow({ entry, selected, dimmed, onSelect }: LibraryItemProps) {
  const statusTitle = getStatusTitle(entry.assistantStatus);
  const dotClass = getStatusDotClass(entry.assistantStatus);

  const handleClick = useCallback(() => {
    onSelect(entry.id);
  }, [entry.id, onSelect]);

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={handleClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-[6px] border px-3.5 py-2 text-left transition-[opacity,border-color,background-color] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary/60 bg-card ring-1 ring-primary/20"
          : "border-transparent bg-card/70 hover:border-border hover:bg-card",
        dimmed && "opacity-55 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <span title={statusTitle} className="flex size-4 shrink-0 items-center justify-center">
        <span className="sr-only">{statusTitle}</span>
        <span className={cn("size-2 rounded-full", dotClass)} aria-hidden="true" />
      </span>

      <span className="w-22 shrink-0 truncate rounded-full border border-border bg-canvas-soft px-2.5 py-0.5 text-center text-[11px] font-medium text-muted-foreground">
        {LIBRARY_CATEGORY_LABELS[entry.category]}
      </span>

      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-card-foreground">
        {entry.title}
      </span>

      <span className="hidden min-w-0 flex-[1.4] truncate text-[13px] text-muted-foreground md:inline">
        {entry.excerpt}
      </span>

      <span className="shrink-0 text-xs text-ink-faint tabular-nums">{entry.updatedAt}</span>
    </button>
  );
}
