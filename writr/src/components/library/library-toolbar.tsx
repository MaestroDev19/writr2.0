import { LayoutGridIcon, ListIcon, PlusIcon, SearchIcon, UploadIcon } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { useCallback } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  LIBRARY_GROUP_FILTERS,
  type LibraryGroupFilter,
  type LibraryViewMode,
} from "@/types/library";

interface GroupFilterPillProps {
  value: LibraryGroupFilter;
  label: string;
  active: boolean;
  onSelect: (group: LibraryGroupFilter) => void;
}

function GroupFilterPill({ value, label, active, onSelect }: GroupFilterPillProps) {
  const reduceMotion = useReducedMotion();
  const pillTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING;

  const handleClick = useCallback(() => {
    onSelect(value);
  }, [onSelect, value]);

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={handleClick}
      className={cn(
        "relative inline-flex h-7 shrink-0 items-center rounded-[6px] px-2.5 text-[13px] font-medium transition-colors duration-120 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring select-none",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId="library-group-pill"
          transition={pillTransition}
          aria-hidden="true"
          className="absolute inset-0 rounded-[6px] bg-card shadow-xs ring-1 ring-border"
        />
      )}
      <span className="relative z-10">{label}</span>
    </button>
  );
}

export interface LibraryToolbarProps {
  filters: {
    query: string;
    group: LibraryGroupFilter;
    onQueryChange: (next: string) => void;
    onGroupChange: (next: LibraryGroupFilter) => void;
  };
  view: {
    mode: LibraryViewMode;
    onModeChange: (mode: LibraryViewMode) => void;
  };
  actions: {
    onImport: () => void;
    onCreateStoryDoc: () => void;
  };
}

export function LibraryToolbar({ filters, view, actions }: LibraryToolbarProps) {
  const handleSearchChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      filters.onQueryChange(event.target.value);
    },
    [filters],
  );

  const handleGridView = useCallback(() => {
    view.onModeChange("grid");
  }, [view]);

  const handleListView = useCallback(() => {
    view.onModeChange("list");
  }, [view]);

  return (
    <div className="shrink-0 border-b border-border bg-canvas px-5 py-2.5 lg:px-6">
      <div className="flex w-full flex-wrap items-center gap-2 xl:flex-nowrap xl:gap-3">
        <div className="relative min-w-44 flex-1 sm:max-w-64">
          <label className="sr-only" htmlFor="library-search">
            Search archive
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="library-search"
            type="search"
            value={filters.query}
            onChange={handleSearchChange}
            placeholder="Search archive..."
            className="h-8 rounded-[6px] border-border bg-card pr-8 pl-8 text-[13px] shadow-none transition-colors duration-120 ease-out"
          />
          <Kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] text-[10px]">
            /
          </Kbd>
        </div>

        <LayoutGroup id="library-group-filters">
          <fieldset
            aria-label="Filter library by group"
            className="flex items-center gap-0.5 overflow-x-auto rounded-[6px] border-0 bg-muted/75 p-0.5"
          >
            {LIBRARY_GROUP_FILTERS.map((item) => (
              <GroupFilterPill
                key={item.value}
                value={item.value}
                label={item.label}
                active={filters.group === item.value}
                onSelect={filters.onGroupChange}
              />
            ))}
          </fieldset>
        </LayoutGroup>

        <div className="ms-auto flex shrink-0 items-center gap-2">
          <fieldset
            aria-label="Library layout"
            className="flex items-center rounded-[6px] border border-border bg-canvas-soft p-0.5"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Card grid view"
              aria-pressed={view.mode === "grid"}
              onClick={handleGridView}
              className={cn(
                "size-7 rounded-[4px] transition-colors duration-120 ease-out",
                view.mode === "grid"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGridIcon className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Compact list view"
              aria-pressed={view.mode === "list"}
              onClick={handleListView}
              className={cn(
                "size-7 rounded-[4px] transition-colors duration-120 ease-out",
                view.mode === "list"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ListIcon className="size-3.5" aria-hidden="true" />
            </Button>
          </fieldset>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={actions.onImport}
            className="h-8 gap-1.5 rounded-[6px] border border-border bg-card px-3 text-[13px] font-medium text-foreground shadow-none transition-colors duration-120 ease-out hover:bg-muted"
          >
            <UploadIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Import</span>
          </Button>

          <Button
            type="button"
            size="sm"
            title="New story document (Ctrl+N)"
            onClick={actions.onCreateStoryDoc}
            className="h-8 gap-1.5 rounded-[6px] bg-primary px-3.5 text-[13px] font-medium text-primary-foreground shadow-none transition-colors duration-120 ease-out hover:bg-primary-active"
          >
            <PlusIcon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New story doc</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
