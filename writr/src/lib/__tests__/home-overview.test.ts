import { beforeEach, describe, expect, it } from "bun:test";

import {
  buildHomeOverview,
  createProjectFromImportedText,
  createProjectWithOpeningChapter,
  extractAuthorFirstName,
  extractPlainExcerpt,
  formatRelativeUpdated,
} from "@/lib/home-overview";
import {
  addBook,
  addChapter,
  getManuscriptSnapshot,
  resetManuscriptForTests,
} from "@/lib/manuscript-store";

describe("home-overview helpers", () => {
  beforeEach(() => {
    resetManuscriptForTests();
  });

  it("identifies first-run state when no books exist", () => {
    const overview = buildHomeOverview(getManuscriptSnapshot());
    expect(overview.isFirstRun).toBe(true);
    expect(overview.continueTarget).toBeNull();
    expect(overview.projects).toHaveLength(0);
    expect(overview.stats).toEqual({
      totalWords: 0,
      activeProjects: 0,
      recentChapters: 0,
    });
  });

  it("creates a project with a validated title and opening chapter", () => {
    const { book, chapter } = createProjectWithOpeningChapter({
      title: "  Mara Chronicles Ravel  ",
    });

    expect(book.title).toBe("Mara Chronicles Ravel");
    expect(chapter.bookId).toBe(book.id);
    expect(chapter.title).toBe("Chapter 1");

    const overview = buildHomeOverview(getManuscriptSnapshot());
    expect(overview.isFirstRun).toBe(false);
    expect(overview.stats.activeProjects).toBe(1);
    expect(overview.stats.recentChapters).toBe(1);
    expect(overview.continueTarget?.heading).toBe("Mara Chronicles Ravel — Chapter 1");
  });

  it("rejects empty project titles via Valibot validation", () => {
    expect(() => createProjectWithOpeningChapter({ title: "   " })).toThrow();
  });

  it("aggregates words, projects, chapters, and lead continue target accurately", () => {
    const first = addBook("Northern Bell-Towers");
    addChapter("Notes", "Tidal charts and masonry sketches.");

    const second = addBook("Mara Chronicles Ravel");
    const ch4 = addChapter(
      "Chapter 4",
      "The tide came up through the lower bell-chamber before anyone heard the rope part.",
    );

    const overview = buildHomeOverview(getManuscriptSnapshot());
    expect(overview.stats.activeProjects).toBe(2);
    expect(overview.stats.recentChapters).toBe(2);
    expect(overview.stats.totalWords).toBe(19);
    expect(overview.projects[0]?.book.id).toBe(second.id);
    expect(overview.projects[1]?.book.id).toBe(first.id);
    expect(overview.continueTarget?.pageId).toBe(ch4.id);
    expect(overview.continueTarget?.hasExcerpt).toBe(true);
  });

  it("creates a book and opening chapter from imported draft text", () => {
    const { book, chapter } = createProjectFromImportedText("   ", "Imported chapter body");
    expect(book.title).toBe("Imported Manuscript");
    expect(chapter.content).toBe("Imported chapter body");
  });
});

describe("home-overview formatting helpers", () => {
  it("formats relative timestamps and excerpts deterministically", () => {
    const baseMs = Date.parse("2026-12-20T16:00:00.000Z");
    expect(formatRelativeUpdated("2026-12-20T15:59:40.000Z", baseMs)).toBe("Updated just now");
    expect(formatRelativeUpdated("2026-12-20T14:00:00.000Z", baseMs)).toBe("Updated 2h ago");
    expect(formatRelativeUpdated("2026-12-17T16:00:00.000Z", baseMs)).toBe("Updated 3d ago");
    expect(formatRelativeUpdated("not-a-date", baseMs)).toBe("Updated recently");

    const long =
      "The tide came up through the lower bell-chamber before anyone heard the rope part, salt blackening the threshold stones.";
    const excerpt = extractPlainExcerpt(long, 60);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(61);
  });

  it("extracts real author first names while ignoring placeholder names", () => {
    expect(extractAuthorFirstName("Local Author")).toBeNull();
    expect(extractAuthorFirstName("   ")).toBeNull();
    expect(extractAuthorFirstName("Ada Lovelace")).toBe("Ada");
  });
});
