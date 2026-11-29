import { BookOpenIcon, PlusIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { LibraryCardItem, LibraryListRow } from "@/components/library/library-card";
import { LibraryInspector } from "@/components/library/library-inspector";
import { LibraryToolbar } from "@/components/library/library-toolbar";
import { NewStoryDocDialog } from "@/components/library/new-story-doc-dialog";
import { Button } from "@/components/ui/button";
import type { LibraryEntry, LibraryGroupFilter, LibraryViewMode } from "@/types/library";

const INITIAL_LIBRARY_ENTRIES: LibraryEntry[] = [
  {
    id: "lib-ferryman",
    title: "The Ferryman",
    category: "character",
    excerpt:
      "Speaks only in tide-bell intervals; keeps a brass tally-slate under his oilskin coat for passengers.",
    content:
      "Speaks only in tide-bell intervals; keeps a brass tally-slate under his oilskin coat for passengers who cannot pay in silver.",
    tags: ["harbor", "act-1"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 4,
    updatedAt: "Today",
  },
  {
    id: "lib-pacing-critique",
    title: "Ch. 3 Pacing Notes",
    category: "critique",
    excerpt:
      "Middle act drags after the dockyard confrontation; trim two exposition paragraphs before the crossing.",
    content:
      "Middle act drags after the dockyard confrontation; trim two exposition paragraphs before the crossing so the arrival at Lock Nine lands with urgency.",
    tags: ["revision", "pacing"],
    group: "critiques",
    assistantStatus: "ready",
    chunkCount: 2,
    updatedAt: "Yesterday",
  },
  {
    id: "lib-subtext-tip",
    title: "Subtext Over Explanation",
    category: "tip",
    excerpt:
      "Never state in dialogue what a prop, gesture, or hesitation can carry for the reader.",
    content:
      "Never state in dialogue what a prop, gesture, or hesitation can carry for the reader. Let characters talk around the real tension.",
    tags: ["craft", "dialogue"],
    group: "tips",
    assistantStatus: "ready",
    chunkCount: 1,
    updatedAt: "Nov 26",
  },
  {
    id: "lib-sealed-ledger",
    title: "The Sealed Ledger",
    category: "lore",
    excerpt:
      "Bound in oiled calfskin with seven names struck out in red wax, recovered from the lower archive.",
    content:
      "Bound in oiled calfskin with seven names struck out in red wax, recovered from the lower archive after the flood of '42.",
    tags: ["archive", "mystery"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 3,
    updatedAt: "Nov 25",
  },
  {
    id: "lib-mourning-crape",
    title: "Mourning Crape Customs",
    category: "research",
    excerpt:
      "Dull black bombazine and heavy crape veils worn for a year and a day before lightening to half-mourning.",
    content:
      "Dull black bombazine and heavy crape veils worn for a year and a day before lightening to slate grey and lavender in half-mourning.",
    tags: ["historical", "wardrobe"],
    group: "research",
    assistantStatus: "ready",
    chunkCount: 5,
    updatedAt: "Nov 24",
  },
  {
    id: "lib-act-one-outline",
    title: "Act I Outline",
    category: "story",
    excerpt:
      "Three-beat opening structure moving from the foundry mark discovery to the midnight sluice crossing.",
    content:
      "Three-beat opening structure moving from the foundry mark discovery to the midnight sluice crossing. Ends on the broken lantern signal.",
    tags: ["outline", "act-1"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 6,
    updatedAt: "Nov 23",
  },
  {
    id: "lib-maras-sword",
    title: "Mara's Sword",
    category: "artifact",
    excerpt:
      "A short river-steel blade stamped with the Lock Nine foundry mark, its shagreen grip darkened by salt.",
    content:
      "A short river-steel blade stamped with the Lock Nine foundry mark, its shagreen grip darkened by salt and lamp oil.",
    tags: ["prop", "mara"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 2,
    updatedAt: "Nov 22",
  },
  {
    id: "lib-lock-nine",
    title: "Lock Nine Sluice",
    category: "location",
    excerpt:
      "Granite chamber where the brackish outer canal meets the freshwater cisterns beneath the guildhall.",
    content:
      "Granite chamber where the brackish outer canal meets the freshwater cisterns beneath the guildhall. Echoes carry across the upper catwalk.",
    tags: ["setting", "canal"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 3,
    updatedAt: "Nov 20",
  },
];

function matchesQuery(entry: LibraryEntry, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  if (entry.title.toLowerCase().includes(normalizedQuery)) return true;
  if (entry.excerpt.toLowerCase().includes(normalizedQuery)) return true;
  return entry.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery));
}

function summarizeExcerpt(content: string): string {
  const trimmed = content.trim();
  if (!trimmed) return "Add notes, details, or references for your story.";
  return trimmed.slice(0, 140);
}

export default function LibraryPage() {
  const [entries, setEntries] = useState<LibraryEntry[]>(INITIAL_LIBRARY_ENTRIES);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<LibraryGroupFilter>("all");
  const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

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

  const handleSelectEntry = useCallback((id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  }, []);

  const handleCloseInspector = useCallback(() => {
    setSelectedId(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    setQuery("");
    setGroup("all");
  }, []);

  const handleImport = useCallback(() => {
    toast.info("File import will connect to local SQLite storage next.");
  }, []);

  const handleCreateStoryDoc = useCallback(() => {
    setCreateDialogOpen(true);
  }, []);

  const handleSaveNewEntries = useCallback((nextEntries: LibraryEntry[]) => {
    if (nextEntries.length === 0) return;
    setEntries((prev) => [...nextEntries, ...prev]);
    setGroup("all");
    setSelectedId(nextEntries[0]?.id ?? null);
    toast.success(
      nextEntries.length === 1
        ? `Saved "${nextEntries[0]?.title ?? "Story doc"}" to Library.`
        : `Saved ${nextEntries.length} cards to Library.`,
    );
  }, []);

  const handleSaveContent = useCallback((id: string, content: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, content, excerpt: summarizeExcerpt(content), updatedAt: "Just now" }
          : item,
      ),
    );
    toast.success("Changes saved.");
  }, []);

  const toolbarFilters = useMemo(
    () => ({ query, group, onQueryChange: setQuery, onGroupChange: setGroup }),
    [group, query],
  );

  const toolbarView = useMemo(() => ({ mode: viewMode, onModeChange: setViewMode }), [viewMode]);

  const toolbarActions = useMemo(
    () => ({ onImport: handleImport, onCreateStoryDoc: handleCreateStoryDoc }),
    [handleCreateStoryDoc, handleImport],
  );

  const inspectorActions = useMemo(
    () => ({
      onSaveContent: handleSaveContent,
      isSaving: false,
    }),
    [handleSaveContent],
  );

  return (
    <section aria-label="Library" className="flex min-h-0 flex-1 flex-col bg-canvas-soft">
      <LibraryToolbar filters={toolbarFilters} view={toolbarView} actions={toolbarActions} />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-y-auto px-5 py-5 lg:px-6 lg:py-6">
          <div className="w-full">
            {filteredEntries.length === 0 && (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center shadow-sm">
                <div className="flex size-10 items-center justify-center rounded-[6px] border border-border bg-canvas-soft text-muted-foreground">
                  <BookOpenIcon className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-foreground">No matching notes</p>
                  <p className="text-[13px] text-muted-foreground">
                    Try another search term, clear your filter, or start a new story document.
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-8 rounded-[6px] px-3 text-[13px] shadow-none transition-colors duration-120 ease-out"
                  >
                    Clear filters
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCreateStoryDoc}
                    className="h-8 gap-1.5 rounded-[6px] px-3.5 text-[13px] shadow-none transition-colors duration-120 ease-out"
                  >
                    <PlusIcon className="size-3.5" aria-hidden="true" />
                    New story doc
                  </Button>
                </div>
              </div>
            )}

            {filteredEntries.length > 0 && viewMode === "grid" && (
              <div
                className={
                  selectedEntry
                    ? "grid grid-cols-1 gap-4 lg:grid-cols-2"
                    : "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
                }
              >
                {filteredEntries.map((entry) => (
                  <LibraryCardItem
                    key={entry.id}
                    entry={entry}
                    selected={entry.id === selectedId}
                    dimmed={selectedId !== null && entry.id !== selectedId}
                    onSelect={handleSelectEntry}
                  />
                ))}
              </div>
            )}

            {filteredEntries.length > 0 && viewMode === "list" && (
              <div className="flex flex-col gap-2">
                {filteredEntries.map((entry) => (
                  <LibraryListRow
                    key={entry.id}
                    entry={entry}
                    selected={entry.id === selectedId}
                    dimmed={selectedId !== null && entry.id !== selectedId}
                    onSelect={handleSelectEntry}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <LibraryInspector
          entry={selectedEntry}
          onClose={handleCloseInspector}
          actions={inspectorActions}
        />
      </div>

      <NewStoryDocDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSaveEntries={handleSaveNewEntries}
      />
    </section>
  );
}
