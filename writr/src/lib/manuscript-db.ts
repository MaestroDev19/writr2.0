import { invoke } from "@tauri-apps/api/core";
import * as v from "valibot";

import { isTauri } from "@/lib/store";
import type { Book, Page } from "@/types";

const BookRowSchema = v.object({
  id: v.pipe(v.string(), v.trim(), v.minLength(1)),
  ownerId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  title: v.pipe(v.string(), v.trim(), v.minLength(1)),
  createdAt: v.string(),
  updatedAt: v.string(),
});

const PageRowSchema = v.object({
  id: v.pipe(v.string(), v.trim(), v.minLength(1)),
  ownerId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  bookId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  title: v.pipe(v.string(), v.trim(), v.minLength(1)),
  content: v.string(),
  isDraft: v.boolean(),
  summary: v.string(),
  flowBullets: v.string(),
  flowUpdatedAtWord: v.number(),
  position: v.number(),
  createdAt: v.string(),
  updatedAt: v.string(),
});

const ManuscriptDataSchema = v.object({
  books: v.array(BookRowSchema),
  pages: v.array(PageRowSchema),
});

export interface PersistedManuscript {
  readonly books: Book[];
  readonly pages: Page[];
}

function browserStorageKey(ownerId: string): string {
  return `writr_manuscript_${ownerId}`;
}

function readBrowserFallback(ownerId: string): PersistedManuscript {
  if (typeof window === "undefined") return { books: [], pages: [] };
  try {
    const raw = window.localStorage.getItem(browserStorageKey(ownerId));
    if (!raw) return { books: [], pages: [] };
    const parsed = v.safeParse(ManuscriptDataSchema, JSON.parse(raw));
    return parsed.success ? parsed.output : { books: [], pages: [] };
  } catch {
    return { books: [], pages: [] };
  }
}

function writeBrowserFallback(ownerId: string, data: PersistedManuscript): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(browserStorageKey(ownerId), JSON.stringify(data));
  } catch {
    // Ignore storage quota or restricted browser context errors
  }
}

export async function loadManuscriptFromDb(ownerId: string): Promise<PersistedManuscript> {
  if (!isTauri) {
    return readBrowserFallback(ownerId);
  }
  const raw: unknown = await invoke("db_load_manuscript", { ownerId });
  return v.parse(ManuscriptDataSchema, raw);
}

export async function persistBook(book: Book): Promise<void> {
  if (!isTauri) {
    const current = readBrowserFallback(book.ownerId);
    const exists = current.books.some((item) => item.id === book.id);
    const books = exists
      ? current.books.map((item) => (item.id === book.id ? book : item))
      : [...current.books, book];
    writeBrowserFallback(book.ownerId, { ...current, books });
    return;
  }
  await invoke("db_upsert_book", { book });
}

export async function removeBookFromDb(ownerId: string, bookId: string): Promise<void> {
  if (!isTauri) {
    const current = readBrowserFallback(ownerId);
    writeBrowserFallback(ownerId, {
      books: current.books.filter((item) => item.id !== bookId),
      pages: current.pages.filter((item) => item.bookId !== bookId),
    });
    return;
  }
  await invoke("db_delete_book", { ownerId, bookId });
}

export async function persistPage(page: Page): Promise<void> {
  if (!isTauri) {
    const current = readBrowserFallback(page.ownerId);
    const exists = current.pages.some((item) => item.id === page.id);
    const pages = exists
      ? current.pages.map((item) => (item.id === page.id ? page : item))
      : [...current.pages, page];
    writeBrowserFallback(page.ownerId, { ...current, pages });
    return;
  }
  await invoke("db_upsert_page", { page });
}

export async function removePageFromDb(ownerId: string, pageId: string): Promise<void> {
  if (!isTauri) {
    const current = readBrowserFallback(ownerId);
    writeBrowserFallback(ownerId, {
      ...current,
      pages: current.pages.filter((item) => item.id !== pageId),
    });
    return;
  }
  await invoke("db_delete_page", { ownerId, pageId });
}

export async function persistPageOrder(
  ownerId: string,
  bookId: string,
  orderedIds: readonly string[],
): Promise<void> {
  if (!isTauri) {
    const current = readBrowserFallback(ownerId);
    const rank = new Map(orderedIds.map((id, index) => [id, index]));
    const pages = current.pages.map((page) => {
      if (page.bookId !== bookId) return page;
      const pos = rank.get(page.id);
      return pos === undefined ? page : { ...page, position: pos };
    });
    writeBrowserFallback(ownerId, { ...current, pages });
    return;
  }
  await invoke("db_reorder_pages", { ownerId, bookId, orderedIds: [...orderedIds] });
}
