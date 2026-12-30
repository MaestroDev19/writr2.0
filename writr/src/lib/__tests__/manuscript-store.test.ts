import { beforeEach, describe, expect, it } from "bun:test";

import {
  addBook,
  addChapter,
  chaptersOf,
  countWords,
  deleteChapter,
  getManuscriptSnapshot,
  isSummarized,
  recentlyEdited,
  renameChapter,
  reorderChapters,
  resetManuscriptForTests,
  saveChapterContent,
  setActiveBook,
  toggleChapterSummarized,
} from "@/lib/manuscript-store";
import { createDocumentReindexer, type ReindexRequest } from "@/lib/reindex";
import type { Page } from "@/types";

function pageStub(id: string, updatedAt: string, summary = ""): Page {
  return {
    id,
    ownerId: "local",
    bookId: "b1",
    title: id,
    content: "",
    isDraft: true,
    summary,
    flowBullets: "",
    flowUpdatedAtWord: 0,
    position: 0,
    createdAt: updatedAt,
    updatedAt,
  };
}

describe("manuscript-store", () => {
  beforeEach(() => {
    resetManuscriptForTests();
  });

  it("counts words across whitespace runs", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  one\ttwo\n\nthree  ")).toBe(3);
  });

  it("creates a book and makes it active", () => {
    const book = addBook("Ravel");
    const state = getManuscriptSnapshot();
    expect(state.books).toHaveLength(1);
    expect(state.activeBookId).toBe(book.id);
  });

  it("rejects blank book titles", () => {
    expect(() => addBook("   ")).toThrow();
  });

  it("creates an Untitled Book when a chapter is added with no book", () => {
    const page = addChapter("Opening", "Call me Ishmael");
    const state = getManuscriptSnapshot();
    expect(state.books[0]?.title).toBe("Untitled Book");
    expect(page.bookId).toBe(state.books[0]?.id ?? "");
    expect(page.content).toBe("Call me Ishmael");
  });

  it("keeps chapters flat and ordered per book", () => {
    const first = addBook("One");
    addChapter("A");
    addChapter("B");
    const second = addBook("Two");
    addChapter("C");
    const { pages } = getManuscriptSnapshot();
    expect(chaptersOf(pages, first.id).map((page) => page.title)).toEqual(["A", "B"]);
    expect(chaptersOf(pages, second.id).map((page) => page.title)).toEqual(["C"]);
    expect(chaptersOf(pages, null)).toEqual([]);
  });

  it("switches active book only to known ids", () => {
    const first = addBook("One");
    addBook("Two");
    setActiveBook(first.id);
    expect(getManuscriptSnapshot().activeBookId).toBe(first.id);
    setActiveBook("missing");
    expect(getManuscriptSnapshot().activeBookId).toBe(first.id);
  });

  it("returns at most five recently edited pages, newest first", () => {
    const pages = ["1", "2", "3", "4", "5", "6"].map((id, index) =>
      pageStub(id, `2026-01-0${index + 1}T00:00:00.000Z`),
    );
    expect(recentlyEdited(pages).map((page) => page.id)).toEqual(["6", "5", "4", "3", "2"]);
  });

  it("treats blank summaries as unsummarized", () => {
    expect(isSummarized(pageStub("a", "2026-01-01T00:00:00.000Z", "  "))).toBe(false);
    expect(isSummarized(pageStub("a", "2026-01-01T00:00:00.000Z", "Done"))).toBe(true);
  });
});

describe("manuscript-store chapter mutations", () => {
  beforeEach(() => {
    resetManuscriptForTests();
  });

  it("reorders chapters within the target book", () => {
    const book = addBook("Ravel");
    const a = addChapter("Ch 1");
    const b = addChapter("Ch 2");
    const c = addChapter("Ch 3");
    reorderChapters(book.id, [c.id, a.id, b.id]);
    const ordered = chaptersOf(getManuscriptSnapshot().pages, book.id).map((page) => page.title);
    expect(ordered).toEqual(["Ch 3", "Ch 1", "Ch 2"]);
  });

  it("renames, toggles summarized status, and deletes chapters cleanly", () => {
    const book = addBook("Ravel");
    const first = addChapter("Draft 1");
    const second = addChapter("Draft 2");

    renameChapter(first.id, "Prologue");
    toggleChapterSummarized(first.id);
    const updated = getManuscriptSnapshot().pages.find((page) => page.id === first.id);
    expect(updated?.title).toBe("Prologue");
    expect(updated ? isSummarized(updated) : false).toBe(true);

    toggleChapterSummarized(first.id);
    const cleared = getManuscriptSnapshot().pages.find((page) => page.id === first.id);
    expect(cleared ? isSummarized(cleared) : true).toBe(false);

    deleteChapter(first.id);
    const remaining = chaptersOf(getManuscriptSnapshot().pages, book.id);
    expect(remaining.map((page) => ({ id: page.id, pos: page.position }))).toEqual([
      { id: second.id, pos: 0 },
    ]);
  });
});

describe("manuscript-store renameChapter invariants", () => {
  beforeEach(() => {
    resetManuscriptForTests();
  });

  it("property: preserves chapter-id, bookId, position, content, and siblings across repeated renames", () => {
    const book = addBook("Ravel");
    const first = addChapter("Chapter 1", "Opening prose");
    const second = addChapter("Chapter 2", "Second chapter prose");
    const candidateTitles = [
      "  Prologue  ",
      "Act I: The Harbor",
      "Chapter 1 — Revised",
      "A".repeat(120),
    ];

    for (const rawTitle of candidateTitles) {
      const renamed = renameChapter(first.id, rawTitle);
      expect(renamed?.id).toBe(first.id);
      expect(renamed?.bookId).toBe(book.id);
      expect(renamed?.ownerId).toBe(first.ownerId);
      expect(renamed?.position).toBe(first.position);
      expect(renamed?.content).toBe("Opening prose");
      expect(renamed?.createdAt).toBe(first.createdAt);
      expect(renamed?.title).toBe(rawTitle.trim());

      const snapshot = getManuscriptSnapshot();
      expect(snapshot.pages.find((p) => p.id === second.id)).toEqual(second);
      expect(snapshot.activeBookId).toBe(book.id);
    }
  });

  it("rejects invalid chapter-id or blank/overlong titles and ignores unknown ids without mutating state", () => {
    addBook("Ravel");
    const chapter = addChapter("Chapter 1", "Keep me");
    const before = getManuscriptSnapshot();

    expect(renameChapter("non-existent-id", "Valid Title")).toBeNull();
    expect(getManuscriptSnapshot()).toBe(before);

    expect(() => renameChapter("   ", "Valid Title")).toThrow();
    expect(() => renameChapter(chapter.id, "   ")).toThrow();
    expect(() => renameChapter(chapter.id, "x".repeat(121))).toThrow();
    expect(getManuscriptSnapshot()).toBe(before);
  });
});

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function createSpyReindexer(delayMs: number) {
  const calls: ReindexRequest[] = [];
  const reindexer = createDocumentReindexer(
    async (request) => {
      calls.push(request);
      return { status: "replaced", version: 1 };
    },
    (error) => {
      throw error;
    },
    delayMs,
  );
  return { calls, reindexer };
}

describe("saveChapterContent + documentReindexer wiring", () => {
  beforeEach(() => {
    resetManuscriptForTests();
  });

  it("property: updates store immediately and collapses rapid saves into one debounced reindex", async () => {
    addBook("Ravel");
    const chapter = addChapter("Ch 1", "Initial");
    const other = addChapter("Ch 2", "Untouched");
    const { calls, reindexer } = createSpyReindexer(25);

    for (const draft of ["First edit", "Second edit", "Final chapter text"]) {
      const saved = saveChapterContent(chapter.id, draft, reindexer);
      expect(saved?.content).toBe(draft);
      expect(getManuscriptSnapshot().pages.find((p) => p.id === chapter.id)?.content).toBe(draft);
    }

    expect(calls).toHaveLength(0);
    await wait(70);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.sourceId).toBe(chapter.id);
    expect(calls[0]?.content).toBe("Final chapter text");
    expect(getManuscriptSnapshot().pages.find((p) => p.id === other.id)?.content).toBe("Untouched");
  });

  it("property: no-op save, unknown page id, and delete never fire stale reindex", async () => {
    addBook("Ravel");
    const chapter = addChapter("Ch 1", "Same text");
    const { calls, reindexer } = createSpyReindexer(25);

    expect(saveChapterContent("missing-page", "Anything", reindexer)).toBeNull();
    expect(saveChapterContent(chapter.id, "Same text", reindexer)?.updatedAt).toBe(
      chapter.updatedAt,
    );

    saveChapterContent(chapter.id, "Edited before delete", reindexer);
    deleteChapter(chapter.id, reindexer);

    await wait(70);
    expect(calls).toHaveLength(0);
  });
});
