import { motion, useReducedMotion } from "motion/react";
import { useCallback } from "react";

import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { LIBRARY_CATEGORY_LABELS, type LibraryEntry } from "@/types/library";

export interface LibraryItemProps {
  entry: LibraryEntry;
  index: number;
  selected: boolean;
  onSelect: (id: string) => void;
}

function formatEntryIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function LibraryCardItem({ entry, index, selected, onSelect }: LibraryItemProps) {
  const reduceMotion = useReducedMotion();
  const categoryLabel = LIBRARY_CATEGORY_LABELS[entry.category];
  const indexLabel = formatEntryIndex(index);

  const handleClick = useCallback(() => {
    onSelect(entry.id);
  }, [entry.id, onSelect]);

  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={handleClick}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING}
      className={cn(
        "group flex w-full flex-col rounded-none border p-5 text-left transition-[border-color,background-color] duration-120 ease-out outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft dark:focus-visible:ring-offset-canvas",
        selected
          ? "border-primary bg-card ring-1 ring-primary/25"
          : "border-foreground/12 bg-card hover:border-foreground/30 hover:bg-muted/35 active:bg-accent/50",
      )}
    >
      <div className="flex flex-col gap-1.5 pb-4">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-foreground uppercase tabular-nums">
          {indexLabel} / {categoryLabel}
        </span>
        <h2 className="line-clamp-1 text-[19px] leading-snug font-normal tracking-tight text-card-foreground">
          {entry.title}
        </h2>
      </div>

      <div className="flex-1 border-t border-foreground/12 py-4">
        <p className="line-clamp-3 text-[13px] leading-6 text-foreground/75">{entry.excerpt}</p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-foreground/12 pt-3.5">
        <span className="text-[10px] leading-none font-normal tracking-[0.06em] text-muted-foreground uppercase tabular-nums">
          Updated {entry.updatedAt}
        </span>
      </div>
    </motion.button>
  );
}

export function LibraryListRow({ entry, index, selected, onSelect }: LibraryItemProps) {
  const reduceMotion = useReducedMotion();
  const categoryLabel = LIBRARY_CATEGORY_LABELS[entry.category];
  const indexLabel = formatEntryIndex(index);

  const handleClick = useCallback(() => {
    onSelect(entry.id);
  }, [entry.id, onSelect]);

  return (
    <Item
      role="listitem"
      variant="outline"
      render={
        <motion.button
          type="button"
          aria-pressed={selected}
          onClick={handleClick}
          whileTap={reduceMotion ? undefined : { scale: 0.992 }}
          transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING}
        />
      }
      className={cn(
        "w-full flex-col items-stretch gap-2 rounded-none px-5 py-4 text-left transition-[border-color,background-color] duration-120 ease-out select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-soft dark:focus-visible:ring-offset-canvas",
        selected
          ? "border-primary bg-card ring-1 ring-primary/25"
          : "border-foreground/12 bg-card hover:border-foreground/30 hover:bg-muted/35 active:bg-accent/50",
      )}
    >
      <div className="flex w-full items-center justify-between gap-4">
        <span className="text-[10px] leading-none font-medium tracking-[0.08em] text-foreground uppercase tabular-nums">
          {indexLabel} / {categoryLabel}
        </span>
        <ItemActions className="shrink-0">
          <span className="text-[10px] leading-none font-normal tracking-[0.06em] text-muted-foreground uppercase tabular-nums">
            Updated {entry.updatedAt}
          </span>
        </ItemActions>
      </div>

      <ItemContent className="min-w-0 gap-1">
        <ItemTitle className="line-clamp-1 text-[19px] leading-snug font-normal tracking-tight text-card-foreground">
          {entry.title}
        </ItemTitle>

        <ItemDescription className="line-clamp-2 text-[13px] leading-6 text-foreground/75">
          {entry.excerpt}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}
