import { LayoutGridIcon, ListIcon, PlusIcon, SearchIcon, UploadIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useMemo } from "react";
import * as v from "valibot";

import { SHARP_KBD } from "@/components/shell/menu-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShortcutKbd } from "@/components/ui/shortcut-kbd";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  LIBRARY_GROUP_FILTERS,
  type LibraryGroupFilter,
  type LibraryViewMode,
} from "@/types/library";

const LibraryGroupFilterSchema = v.picklist(["all", "story", "research", "critiques", "tips"]);
const LibraryViewModeSchema = v.picklist(["grid", "list"]);

const SEGMENTED_GROUP_CLASS =
  "h-9 items-stretch rounded-none border border-border bg-transparent p-1";
const SEGMENTED_ITEM_CLASS =
  "h-full min-w-7 gap-2 rounded-none px-3 text-xs font-medium text-muted-foreground shadow-none ring-0 transition-colors duration-120 hover:bg-foreground/[0.07] hover:text-foreground aria-pressed:bg-foreground/[0.1] aria-pressed:text-foreground aria-pressed:shadow-none aria-pressed:ring-0 data-pressed:bg-foreground/[0.1] data-pressed:text-foreground data-pressed:shadow-none data-pressed:ring-0";
const SEGMENTED_ICON_ITEM_CLASS =
  "relative h-full w-7 min-w-7 rounded-none p-0 text-muted-foreground shadow-none ring-0 transition-colors duration-120 after:absolute after:-inset-1.5 after:content-[''] hover:bg-foreground/[0.07] hover:text-foreground aria-pressed:bg-foreground/[0.1] aria-pressed:text-foreground aria-pressed:shadow-none aria-pressed:ring-0 data-pressed:bg-foreground/[0.1] data-pressed:text-foreground data-pressed:shadow-none data-pressed:ring-0";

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

  const handleGroupValueChange = useCallback(
    (groupValue: string[]) => {
      const parsed = v.safeParse(LibraryGroupFilterSchema, groupValue[0]);
      if (parsed.success) {
        filters.onGroupChange(parsed.output);
      }
    },
    [filters],
  );

  const handleViewValueChange = useCallback(
    (groupValue: string[]) => {
      const parsed = v.safeParse(LibraryViewModeSchema, groupValue[0]);
      if (parsed.success) {
        view.onModeChange(parsed.output);
      }
    },
    [view],
  );

  const groupValues = useMemo(() => [filters.group], [filters.group]);
  const viewValues = useMemo(() => [view.mode], [view.mode]);

  return (
    <div className="flex min-h-14 shrink-0 items-center border-b border-foreground/12 bg-canvas px-6 py-2 lg:px-8">
      <div className="flex w-full flex-wrap items-center gap-3 xl:flex-nowrap xl:gap-4">
        <div className="relative min-w-44 flex-1 sm:max-w-64">
          <label className="sr-only" htmlFor="library-search">
            Search archive
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 start-3 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="library-search"
            type="search"
            value={filters.query}
            onChange={handleSearchChange}
            placeholder="Search archive..."
            className="h-9 rounded-none border-border bg-transparent ps-8 pe-8 text-[13px] shadow-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
          <ShortcutKbd
            keys={["/"]}
            className={`pointer-events-none absolute top-1/2 end-2 -translate-y-1/2 ${SHARP_KBD}`}
          />
        </div>

        <ToggleGroup
          aria-label="Filter library by group"
          variant="segmented"
          size="sm"
          spacing={1}
          value={groupValues}
          onValueChange={handleGroupValueChange}
          className={`max-w-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${SEGMENTED_GROUP_CLASS}`}
        >
          {LIBRARY_GROUP_FILTERS.map((item) => {
            return (
              <ToggleGroupItem key={item.value} value={item.value} className={SEGMENTED_ITEM_CLASS}>
                <span>{item.label}</span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>

        <div className="ms-auto flex shrink-0 items-center gap-2">
          <ToggleGroup
            aria-label="Library layout"
            variant="segmented"
            size="sm"
            spacing={1}
            value={viewValues}
            onValueChange={handleViewValueChange}
            className={SEGMENTED_GROUP_CLASS}
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    value="grid"
                    aria-label="Card grid view"
                    className={SEGMENTED_ICON_ITEM_CLASS}
                  />
                }
              >
                <LayoutGridIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Card Grid View</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    value="list"
                    aria-label="Compact list view"
                    className={SEGMENTED_ICON_ITEM_CLASS}
                  />
                }
              >
                <ListIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Compact List View</TooltipContent>
            </Tooltip>
          </ToggleGroup>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={actions.onImport}
                  className="relative h-9 rounded-none px-3 shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                />
              }
            >
              <UploadIcon
                data-icon="inline-start"
                className="text-muted-foreground"
                aria-hidden="true"
              />
              <span>Import</span>
            </TooltipTrigger>
            <TooltipContent side="bottom">Import Source (Web, Text, File)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  size="sm"
                  onClick={actions.onCreateStoryDoc}
                  className="relative h-9 rounded-none px-3 shadow-none after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                />
              }
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">New Story Doc</span>
              <span className="sm:hidden">New</span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>New Story Document</span>
              <ShortcutKbd keys={["mod", "N"]} />
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
