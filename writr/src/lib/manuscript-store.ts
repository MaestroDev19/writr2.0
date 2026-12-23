import { useSyncExternalStore } from "react";
import * as v from "valibot";

import { type DocumentReindexer, documentReindexer } from "@/lib/reindex";
import { nowIso } from "@/lib/utils";
import {
  type Book,
  type CreateBookOptions,
  CreateBookOptionsSchema,
  type CreatePageOptions,
  CreatePageOptionsSchema,
  type CreateStoryDocOptions,
  CreateStoryDocOptionsSchema,
  type Page,
  type StoryDoc,
  type StoryDocKind,
  type StoryDocType,
} from "@/types";

const LOCAL_OWNER_ID = "local";
const DEFAULT_BOOK_TITLE = "Untitled Book";
const RECENT_LIMIT = 5;
const WORD_PATTERN = /\S+/g;
const CRAFT_DOC_TYPES: ReadonlySet<StoryDocType> = new Set(["style_guide", "theme"]);
const ChapterTitleSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120));
const ChapterIdSchema = v.pipe(v.string(), v.trim(), v.minLength(1));
const ChapterContentSchema = v.string();

export interface ManuscriptSnapshot {
  readonly books: readonly Book[];
  readonly pages: readonly Page[];
  readonly activeBookId: string | null;
  readonly activePageId: string | null;
}

const EMPTY_SNAPSHOT: ManuscriptSnapshot = {
  books: [],
  pages: [],
  activeBookId: null,
  activePageId: null,
};

type StoreListener = () => void;

const listeners = new Set<StoreListener>();
let snapshot: ManuscriptSnapshot = EMPTY_SNAPSHOT;

export function commit(next: ManuscriptSnapshot): void {
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function defaultKindForDocType(docType: StoryDocType): StoryDocKind {
  return CRAFT_DOC_TYPES.has(docType) ? "craft" : "canon";
}

export function nextPosition(items: readonly { position: number }[]): number {
  if (items.length === 0) return 0;
  return Math.max(...items.map((item) => item.position)) + 1;
}

export function createBook(options: CreateBookOptions): Book {
  const valid = v.parse(CreateBookOptionsSchema, options);
  const now = nowIso();

  return {
    id: crypto.randomUUID(),
    ownerId: valid.ownerId,
    title: valid.title,
    createdAt: now,
    updatedAt: now,
  };
}

export function createPage(
  options: CreatePageOptions,
  existingPages: readonly { position: number }[] = [],
  content = "",
): Page {
  const valid = v.parse(CreatePageOptionsSchema, options);
  const now = nowIso();

  return {
    id: crypto.randomUUID(),
    ownerId: valid.ownerId,
    bookId: valid.bookId,
    title: valid.title,
    content,
    isDraft: true,
    summary: "",
    flowBullets: "",
    flowUpdatedAtWord: 0,
    position: nextPosition(existingPages),
    createdAt: now,
    updatedAt: now,
  };
}

export function createStoryDoc(
  options: CreateStoryDocOptions,
  existingDocs: readonly { position: number }[] = [],
): StoryDoc {
  const valid = v.parse(CreateStoryDocOptionsSchema, options);
  const now = nowIso();

  return {
    id: crypto.randomUUID(),
    ownerId: valid.ownerId,
    bookId: valid.bookId,
    docType: valid.docType,
    kind: valid.kind ?? defaultKindForDocType(valid.docType),
    title: valid.title,
    aliases: valid.aliases,
    card: valid.card,
    content: valid.content,
    position: nextPosition(existingDocs),
    createdAt: now,
    updatedAt: now,
  };
}

export function countWords(text: string): number {
  return text.match(WORD_PATTERN)?.length ?? 0;
}

export function isSummarized(page: Page): boolean {
  return page.summary.trim().length > 0;
}

export function chaptersOf(pages: readonly Page[], bookId: string | null): Page[] {
  if (bookId === null) return [];
  return pages.filter((page) => page.bookId === bookId).sort((a, b) => a.position - b.position);
}

export function recentlyEdited(pages: readonly Page[], limit = RECENT_LIMIT): Page[] {
  // Reverse first so the sort's stability puts the newest insertion first on timestamp ties.
  return [...pages]
    .reverse()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export function addBook(title: string): Book {
  const book = createBook({ title, ownerId: LOCAL_OWNER_ID });
  commit({ ...snapshot, books: [...snapshot.books, book], activeBookId: book.id });

  return book;
}

function resolveActiveBook(): Book {
  const active = snapshot.books.find((book) => book.id === snapshot.activeBookId);
  return active ?? addBook(DEFAULT_BOOK_TITLE);
}

export function addChapter(title: string, content = ""): Page {
  const book = resolveActiveBook();
  const siblings = chaptersOf(snapshot.pages, book.id);
  const page = createPage({ title, ownerId: LOCAL_OWNER_ID, bookId: book.id }, siblings, content);
  commit({ ...snapshot, pages: [...snapshot.pages, page] });
  return page;
}

export function setActiveBook(bookId: string): void {
  if (snapshot.activeBookId === bookId) return;
  if (!snapshot.books.some((book) => book.id === bookId)) return;
  commit({ ...snapshot, activeBookId: bookId });
}

export function findPage(pageId: string): Page | undefined {
  return snapshot.pages.find((page) => page.id === pageId);
}

export function reorderChapters(bookId: string, orderedPageIds: readonly string[]): void {
  const rank = new Map(orderedPageIds.map((id, index) => [id, index]));
  let changed = false;
  const pages = snapshot.pages.map((page) => {
    if (page.bookId !== bookId) return page;
    const nextPos = rank.get(page.id);
    if (nextPos === undefined || nextPos === page.position) return page;
    changed = true;
    return { ...page, position: nextPos };
  });
  if (changed) commit({ ...snapshot, pages });
}

export function renameChapter(pageId: string, rawTitle: string): void {
  const title = v.parse(ChapterTitleSchema, rawTitle);
  const now = nowIso();
  let changed = false;
  const pages = snapshot.pages.map((page) => {
    if (page.id !== pageId || page.title === title) return page;
    changed = true;
    return { ...page, title, updatedAt: now };
  });
  if (changed) commit({ ...snapshot, pages });
}

export function saveChapterContent(
  rawPageId: string,
  rawContent: string,
  reindexer: DocumentReindexer = documentReindexer,
): Page | null {
  const pageId = v.parse(ChapterIdSchema, rawPageId);
  const content = v.parse(ChapterContentSchema, rawContent);
  const existing = snapshot.pages.find((page) => page.id === pageId);
  if (!existing) return null;
  if (existing.content === content) return existing;

  const updated: Page = { ...existing, content, updatedAt: nowIso() };
  const pages = snapshot.pages.map((page) => (page.id === pageId ? updated : page));
  commit({ ...snapshot, pages });
  reindexer.schedule(updated);
  return updated;
}

export function deleteChapter(
  pageId: string,
  reindexer: DocumentReindexer = documentReindexer,
): void {
  const target = snapshot.pages.find((page) => page.id === pageId);
  if (!target) return;
  reindexer.cancel(pageId);
  const remaining = snapshot.pages.filter((page) => page.id !== pageId);
  const siblingIds = chaptersOf(remaining, target.bookId).map((page) => page.id);
  const rank = new Map(siblingIds.map((id, index) => [id, index]));
  const pages = remaining.map((page) => {
    const pos = rank.get(page.id);
    return pos === undefined ? page : { ...page, position: pos };
  });
  commit({ ...snapshot, pages });
}

export function toggleChapterSummarized(pageId: string): void {
  const now = nowIso();
  let changed = false;
  const pages = snapshot.pages.map((page) => {
    if (page.id !== pageId) return page;
    changed = true;
    const nextSummary = isSummarized(page) ? "" : "Summarized";
    return { ...page, summary: nextSummary, updatedAt: now };
  });
  if (changed) commit({ ...snapshot, pages });
}

export function getManuscriptSnapshot(): ManuscriptSnapshot {
  return snapshot;
}

export function subscribeManuscript(listener: StoreListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useManuscript(): ManuscriptSnapshot {
  return useSyncExternalStore(subscribeManuscript, getManuscriptSnapshot, () => EMPTY_SNAPSHOT);
}

/** @internal Reset manuscript state between unit tests. */
export function resetManuscriptForTests(): void {
  listeners.clear();
  snapshot = EMPTY_SNAPSHOT;
}
