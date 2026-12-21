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
  setActiveBook,
  toggleChapterSummarized,
} from "@/lib/manuscript-store";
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
