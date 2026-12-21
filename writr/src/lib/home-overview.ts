import * as v from "valibot";

import {
  type ManuscriptSnapshot,
  addBook,
  addChapter,
  chaptersOf,
  countWords,
} from "@/lib/manuscript-store";
import type { Book, Page } from "@/types";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const DEFAULT_OPENING_CHAPTER = "Chapter 1";
const DEFAULT_PLACEHOLDER_NAMES = new Set(["local author", "author"]);

export const NewProjectInputSchema = v.object({
  title: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Enter a project title."),
    v.maxLength(120, "Keep the title under 120 characters."),
  ),
  openingChapterTitle: v.optional(
    v.pipe(v.string(), v.trim(), v.maxLength(120, "Keep the chapter title under 120 characters.")),
  ),
});

export type NewProjectInput = v.InferInput<typeof NewProjectInputSchema>;

export interface HomeStats {
  readonly totalWords: number;
  readonly activeProjects: number;
  readonly recentChapters: number;
}

export interface HomeContinueTarget {
  readonly bookId: string;
  readonly pageId: string | null;
  readonly bookTitle: string;
  readonly chapterTitle: string | null;
  readonly heading: string;
  readonly excerpt: string;
  readonly hasExcerpt: boolean;
  readonly updatedLabel: string;
  readonly targetPath: string;
}

export interface HomeProjectSummary {
  readonly book: Book;
  readonly indexLabel: string;
  readonly categoryLabel: string;
  readonly excerpt: string;
  readonly wordCount: number;
  readonly chapterCount: number;
  readonly updatedLabel: string;
  readonly latestActivityIso: string;
  readonly targetPath: string;
}

export interface HomeOverview {
  readonly isFirstRun: boolean;
  readonly stats: HomeStats;
  readonly continueTarget: HomeContinueTarget | null;
  readonly projects: readonly HomeProjectSummary[];
}

export function buildWriteChapterPath(bookId: string, pageId: string): string {
  return `/workspace/write/${encodeURIComponent(bookId)}/${encodeURIComponent(pageId)}`;
}

export function extractAuthorFirstName(rawName: string | null | undefined): string | null {
  const cleaned = rawName?.trim() ?? "";
  if (!cleaned || DEFAULT_PLACEHOLDER_NAMES.has(cleaned.toLowerCase())) {
    return null;
  }
  const firstToken = cleaned.split(/\s+/)[0] ?? "";
  return firstToken.length > 0 ? firstToken : null;
}

export function formatRelativeUpdated(isoDate: string, nowMs = Date.now()): string {
  const parsedMs = Date.parse(isoDate);
  if (Number.isNaN(parsedMs)) {
    return "Updated recently";
  }
  const elapsedMs = Math.max(0, nowMs - parsedMs);
  if (elapsedMs < MINUTE_MS) return "Updated just now";
  if (elapsedMs < HOUR_MS) return `Updated ${Math.floor(elapsedMs / MINUTE_MS)}m ago`;
  if (elapsedMs < DAY_MS) return `Updated ${Math.floor(elapsedMs / HOUR_MS)}h ago`;
  if (elapsedMs < WEEK_MS) return `Updated ${Math.floor(elapsedMs / DAY_MS)}d ago`;
  return `Updated ${Math.floor(elapsedMs / WEEK_MS)}w ago`;
}

export function extractPlainExcerpt(content: string, maxLength = 148): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (!normalized || normalized.length <= maxLength) {
    return normalized;
  }
  const slice = normalized.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(" ");
  const boundary = lastSpace > Math.floor(maxLength * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${boundary.replace(/[.,;:!?-]+$/, "")}…`;
}

function findLatestChapter(chapters: readonly Page[]): Page | null {
  if (chapters.length === 0) return null;
  return [...chapters].reverse().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

function formatChapterCategory(chapterCount: number): string {
  if (chapterCount === 0) return "DRAFT";
  return chapterCount === 1 ? "1 CHAPTER" : `${chapterCount} CHAPTERS`;
}

function summarizeBook(book: Book, pages: readonly Page[], nowMs: number): HomeProjectSummary {
  const chapters = chaptersOf(pages, book.id);
  const latestChapter = findLatestChapter(chapters);
  const chapterWithText =
    [...chapters]
      .reverse()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .find((chapter) => chapter.content.trim().length > 0) ?? null;

  const wordCount = chapters.reduce((sum, chapter) => sum + countWords(chapter.content), 0);
  const latestIso = latestChapter?.updatedAt ?? book.updatedAt;
  const rawExcerpt = chapterWithText ? extractPlainExcerpt(chapterWithText.content, 112) : "";
  const excerpt =
    rawExcerpt || "Blank manuscript ready for its opening lines. Open to begin drafting.";
  const targetPath = latestChapter
    ? buildWriteChapterPath(book.id, latestChapter.id)
    : "/workspace/write";

  return {
    book,
    indexLabel: "01",
    categoryLabel: formatChapterCategory(chapters.length),
    excerpt,
    wordCount,
    chapterCount: chapters.length,
    updatedLabel: formatRelativeUpdated(latestIso, nowMs),
    latestActivityIso: latestIso,
    targetPath,
  };
}

function resolveContinueTarget(
  snapshot: ManuscriptSnapshot,
  orderedProjects: readonly HomeProjectSummary[],
  nowMs: number,
): HomeContinueTarget | null {
  const leadProject = orderedProjects[0];
  if (!leadProject) return null;

  const chapters = chaptersOf(snapshot.pages, leadProject.book.id);
  const latestChapter = findLatestChapter(chapters);
  if (!latestChapter) {
    return {
      bookId: leadProject.book.id,
      pageId: null,
      bookTitle: leadProject.book.title,
      chapterTitle: null,
      heading: leadProject.book.title,
      excerpt: "No chapters drafted yet. Continue to create Chapter 1 and begin writing.",
      hasExcerpt: false,
      updatedLabel: leadProject.updatedLabel,
      targetPath: "/workspace/write",
    };
  }

  const snippet = extractPlainExcerpt(latestChapter.content, 156);
  return {
    bookId: leadProject.book.id,
    pageId: latestChapter.id,
    bookTitle: leadProject.book.title,
    chapterTitle: latestChapter.title,
    heading: `${leadProject.book.title} — ${latestChapter.title}`,
    excerpt: snippet || "Empty chapter draft — pick up right at the opening line.",
    hasExcerpt: snippet.length > 0,
    updatedLabel: formatRelativeUpdated(latestChapter.updatedAt, nowMs),
    targetPath: buildWriteChapterPath(leadProject.book.id, latestChapter.id),
  };
}

export function buildHomeOverview(snapshot: ManuscriptSnapshot, nowMs = Date.now()): HomeOverview {
  if (snapshot.books.length === 0) {
    return {
      isFirstRun: true,
      stats: { totalWords: 0, activeProjects: 0, recentChapters: 0 },
      continueTarget: null,
      projects: [],
    };
  }

  const summaries = [...snapshot.books]
    .reverse()
    .map((book) => summarizeBook(book, snapshot.pages, nowMs))
    .sort((a, b) => b.latestActivityIso.localeCompare(a.latestActivityIso))
    .map((item, idx) => ({
      ...item,
      indexLabel: String(idx + 1).padStart(2, "0"),
    }));

  const totalWords = summaries.reduce((sum, project) => sum + project.wordCount, 0);
  const recentChapters = summaries.reduce((sum, project) => sum + project.chapterCount, 0);

  return {
    isFirstRun: false,
    stats: {
      totalWords,
      activeProjects: summaries.length,
      recentChapters,
    },
    continueTarget: resolveContinueTarget(snapshot, summaries, nowMs),
    projects: summaries,
  };
}

export function createProjectWithOpeningChapter(rawInput: unknown): { book: Book; chapter: Page } {
  const parsed = v.parse(NewProjectInputSchema, rawInput);
  const chapterTitle =
    parsed.openingChapterTitle && parsed.openingChapterTitle.length > 0
      ? parsed.openingChapterTitle
      : DEFAULT_OPENING_CHAPTER;
  const book = addBook(parsed.title);
  const chapter = addChapter(chapterTitle);
  return { book, chapter };
}

export function createProjectFromImportedText(
  rawTitle: string,
  content: string,
): { book: Book; chapter: Page } {
  const normalizedTitle = rawTitle.trim().slice(0, 120) || "Imported Manuscript";
  const parsed = v.parse(NewProjectInputSchema, {
    title: normalizedTitle,
    openingChapterTitle: DEFAULT_OPENING_CHAPTER,
  });
  const book = addBook(parsed.title);
  const chapter = addChapter(DEFAULT_OPENING_CHAPTER, content);
  return { book, chapter };
}
