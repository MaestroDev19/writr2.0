import { beforeEach, describe, expect, it } from "bun:test";

import {
  clampSourcesPaneWidth,
  getLibraryArchiveSnapshot,
  getSourcesPaneSnapshot,
  isSavedSourceEntry,
  parseSourcesPanePrefs,
  prependLibraryEntries,
  resetLibraryStoreForTests,
  resolveSourceKind,
  SOURCES_PANE_DEFAULT_PX,
  SOURCES_PANE_MAX_PX,
  SOURCES_PANE_MIN_PX,
  SOURCES_STORAGE_KEY,
  setSourcesPaneWidthPx,
  toggleSourcesPane,
} from "@/lib/library-store";
import type { LibraryEntry } from "@/types/library";

function makeEntry(overrides: Partial<LibraryEntry>): LibraryEntry {
  return {
    id: "test-1",
    ownerId: "local",
    title: "Sample",
    category: "character",
    excerpt: "Sample excerpt",
    content: "Sample content",
    tags: [],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 1,
    updatedAt: "Today",
    ...overrides,
  };
}

describe("source classification and shared archive", () => {
  beforeEach(() => {
    resetLibraryStoreForTests();
  });

  it("filters imported web/file and research entries while excluding Story Bible cards", () => {
    const characterCard = makeEntry({ category: "character", group: "story" });
    const webSource = makeEntry({
      category: "lore",
      group: "story",
      metadata: { source: "web", sourceUrl: "https://example.com/a", createdAt: "2026-12-01" },
    });
    const docxFile = makeEntry({
      category: "other",
      group: "story",
      metadata: {
        source: "manual",
        extension: "docx",
        fileName: "a.docx",
        createdAt: "2026-12-01",
      },
    });
    const researchNote = makeEntry({ category: "research", group: "research" });

    expect(isSavedSourceEntry(characterCard)).toBe(false);
    expect(isSavedSourceEntry(webSource)).toBe(true);
    expect(isSavedSourceEntry(docxFile)).toBe(true);
    expect(isSavedSourceEntry(researchNote)).toBe(true);

    expect(resolveSourceKind(webSource)).toBe("web");
    expect(resolveSourceKind(docxFile)).toBe("docx");
    expect(resolveSourceKind(researchNote)).toBe("research");
  });

  it("updates sourceEntries immediately when prepending new research entries", () => {
    const initialCount = getLibraryArchiveSnapshot().sourceEntries.length;
    prependLibraryEntries([
      makeEntry({
        id: "new-txt",
        title: "Harbor Log",
        category: "research",
        group: "research",
        metadata: {
          source: "manual",
          extension: "txt",
          fileName: "log.txt",
          createdAt: "2026-12-02",
        },
      }),
    ]);
    const next = getLibraryArchiveSnapshot().sourceEntries;
    expect(next.length).toBe(initialCount + 1);
    expect(resolveSourceKind(next[0] ?? makeEntry({}))).toBe("txt");
  });
});

describe("sources pane width clamping and persistence", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (k: string) => storage.get(k) ?? null,
          setItem: (k: string, val: string) => storage.set(k, val),
        },
        matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
      },
    });
    resetLibraryStoreForTests();
  });

  it("clamps right-docked Sources width within 300..480px and validates persisted JSON", () => {
    expect(clampSourcesPaneWidth(180)).toBe(SOURCES_PANE_MIN_PX);
    expect(clampSourcesPaneWidth(600)).toBe(SOURCES_PANE_MAX_PX);
    expect(clampSourcesPaneWidth(Number.NaN)).toBe(SOURCES_PANE_DEFAULT_PX);
    expect(parseSourcesPanePrefs("corrupt")).toEqual({
      open: true,
      widthPx: SOURCES_PANE_DEFAULT_PX,
    });

    setSourcesPaneWidthPx(400);
    expect(getSourcesPaneSnapshot().widthPx).toBe(400);
    toggleSourcesPane();
    expect(getSourcesPaneSnapshot().open).toBe(false);
    expect(storage.get(SOURCES_STORAGE_KEY)).toBe(JSON.stringify({ open: false, widthPx: 400 }));
  });
});
