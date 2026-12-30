import { BookOpenIcon, PlusIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { ImportSourceDialog } from "@/components/library/import-source-dialog";
import { LibraryCardItem, LibraryListRow } from "@/components/library/library-card";
import { LibraryReadingSheet } from "@/components/library/library-inspector";
import { LibraryToolbar } from "@/components/library/library-toolbar";
import { NewStoryDocDrawer } from "@/components/library/new-story-doc-dialog";
import { Button } from "@/components/ui/button";
import { ItemGroup } from "@/components/ui/item";
import { setNewStoryDocOpen, useCommandStore } from "@/lib/commands";
import { prependLibraryEntries, useLibraryArchive } from "@/lib/library-store";
import type { ImportSourceMode } from "@/lib/source-import";
import {
  getScrollTop,
  recordScrollTop,
  resetLibraryFilters,
  setLibraryGroup,
  setLibraryQuery,
  setLibrarySelectedId,
  setLibraryViewMode,
  useLibraryViewState,
} from "@/lib/view-state-store";
import type { LibraryEntry } from "@/types/library";

const LIBRARY_SCROLL_KEY = "/workspace/library";

function matchesQuery(entry: LibraryEntry, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  if (entry.title.toLowerCase().includes(normalizedQuery)) return true;
  if (entry.excerpt.toLowerCase().includes(normalizedQuery)) return true;
  return entry.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery));
}

export default function LibraryPage() {
  const { entries } = useLibraryArchive();
  const { query, group, viewMode, selectedId } = useLibraryViewState();
  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<ImportSourceMode>("file");
  const { newStoryDocOpen } = useCommandStore();

  const restoreScrollRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const saved = getScrollTop(LIBRARY_SCROLL_KEY);
    if (saved > 0) {
      el.scrollTop = saved;
    }
  }, []);

  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    recordScrollTop(LIBRARY_SCROLL_KEY, event.currentTarget.scrollTop);
  }, []);

  const filteredEntries = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (group !== "all" && entry.group !== group) return false;
      return matchesQuery(entry, normalized);
    });
  }, [entries, group, query]);

  const selectedEntry = useMemo(
    () => entries.find((item) => item.id === selectedId) ?? null,
    [entries, selectedId],
  );

  const selectedEntryIndex = useMemo(() => {
    if (!selectedEntry) return undefined;
    const idx = filteredEntries.findIndex((item) => item.id === selectedEntry.id);
    return idx >= 0 ? idx : undefined;
  }, [filteredEntries, selectedEntry]);

  const handleSelectEntry = useCallback(
    (id: string) => {
      setLibrarySelectedId(selectedId === id ? null : id);
    },
    [selectedId],
  );

  const handleCloseReader = useCallback(() => {
    setLibrarySelectedId(null);
  }, []);

  const handleReaderOpenChange = useCallback((open: boolean) => {
    if (!open) setLibrarySelectedId(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    resetLibraryFilters();
  }, []);

  const handleImportToolbarClick = useCallback(() => {
    setImportMode("file");
    setImportOpen(true);
  }, []);

  const handleCreateStoryDoc = useCallback(() => {
    setNewStoryDocOpen(true);
  }, []);

  const handleSourceImported = useCallback((entry: LibraryEntry) => {
    prependLibraryEntries([entry]);
    setLibraryGroup("all");
    setLibrarySelectedId(entry.id);
    toast.success(`Imported "${entry.title}" to Library.`);
  }, []);

  const handleSaveNewEntries = useCallback((nextEntries: LibraryEntry[]) => {
    if (nextEntries.length === 0) return;
    prependLibraryEntries(nextEntries);
    setLibraryGroup("all");
    setLibrarySelectedId(nextEntries[0]?.id ?? null);
    toast.success(
      nextEntries.length === 1
        ? `Saved "${nextEntries[0]?.title ?? "Story doc"}" to Library.`
        : `Saved ${nextEntries.length} cards to Library.`,
    );
  }, []);

  const toolbarFilters = useMemo(
    () => ({ query, group, onQueryChange: setLibraryQuery, onGroupChange: setLibraryGroup }),
    [group, query],
  );

  const toolbarView = useMemo(
    () => ({ mode: viewMode, onModeChange: setLibraryViewMode }),
    [viewMode],
  );

  const toolbarActions = useMemo(
    () => ({
      onImport: handleImportToolbarClick,
      onCreateStoryDoc: handleCreateStoryDoc,
    }),
    [handleCreateStoryDoc, handleImportToolbarClick],
  );

  return (
    <section
      aria-labelledby="library-page-heading"
      className="flex min-h-0 flex-1 flex-col bg-canvas-soft dark:bg-canvas"
    >
      <h1 id="library-page-heading" className="sr-only">
        Library
      </h1>
      <LibraryToolbar filters={toolbarFilters} view={toolbarView} actions={toolbarActions} />

      <div
        ref={restoreScrollRef}
        data-scroll-view="library"
        data-scroll-key={LIBRARY_SCROLL_KEY}
        onScroll={handleScroll}
        className="min-w-0 flex-1 overflow-y-auto px-6 py-6 lg:px-8 lg:py-8"
      >
        <div className="w-full">
          {filteredEntries.length === 0 && (
            <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-4 rounded-xl border border-border bg-card px-6 py-12 text-center shadow-xs">
              <div className="flex size-10 items-center justify-center rounded-md border border-border bg-canvas-soft text-muted-foreground">
                <BookOpenIcon className="size-4" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-foreground">No matching notes</p>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Try another search term, clear your filter, or start a new story document.
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-9 rounded-md border-border px-4 text-[13px] shadow-xs transition-colors duration-120 ease-out hover:bg-foreground/[0.07] active:bg-foreground/[0.12]"
                >
                  Clear filters
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateStoryDoc}
                  className="h-9 gap-2 rounded-md px-4 text-[13px] shadow-xs transition-colors duration-120 ease-out"
                >
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  New story doc
                </Button>
              </div>
            </div>
          )}

          {filteredEntries.length > 0 && viewMode === "grid" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredEntries.map((entry, index) => (
                <LibraryCardItem
                  key={entry.id}
                  entry={entry}
                  index={index}
                  selected={entry.id === selectedId}
                  onSelect={handleSelectEntry}
                />
              ))}
            </div>
          )}

          {filteredEntries.length > 0 && viewMode === "list" && (
            <ItemGroup className="gap-3">
              {filteredEntries.map((entry, index) => (
                <LibraryListRow
                  key={entry.id}
                  entry={entry}
                  index={index}
                  selected={entry.id === selectedId}
                  onSelect={handleSelectEntry}
                />
              ))}
            </ItemGroup>
          )}
        </div>
      </div>

      {selectedEntry && (
        <LibraryReadingSheet
          key={selectedEntry.id}
          open
          entry={selectedEntry}
          entryIndex={selectedEntryIndex}
          onOpenChange={handleReaderOpenChange}
          onCloseAll={handleCloseReader}
        />
      )}

      <ImportSourceDialog
        open={importOpen}
        initialMode={importMode}
        onOpenChange={setImportOpen}
        onImported={handleSourceImported}
      />

      <NewStoryDocDrawer
        open={newStoryDocOpen}
        onOpenChange={setNewStoryDocOpen}
        onSaveEntries={handleSaveNewEntries}
      />
    </section>
  );
}
