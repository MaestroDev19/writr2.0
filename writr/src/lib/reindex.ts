import * as v from "valibot";

import { chunkText } from "@/lib/chunking";
import { createKeyedDebouncer } from "@/lib/debounce";
import type { Page } from "@/types";

/** Trailing debounce for re-indexing. Disk save stays instant and is never debounced. */
export const REINDEX_DELAY_MS = 750;
const CHARS_PER_TOKEN = 4;

export interface ReindexChunk {
  sectionIndex: number;
  sectionTitle: string | null;
  chunkIndex: number;
  content: string;
  contentHash: string;
  tokenCount: number;
}

/** Mirrors Rust `ReplaceRequest` (camelCase, `deny_unknown_fields`). */
export interface ReindexRequest {
  ownerId: string;
  sourceType: "draft";
  sourceId: string;
  bookId: string;
  kind: "canon";
  docType: "manuscript";
  chunks: ReindexChunk[];
}

export const ReindexOutcomeSchema = v.object({
  status: v.picklist(["replaced", "superseded"]),
  version: v.optional(v.number()),
  unchanged: v.optional(v.boolean()),
});

export type ReindexOutcome = v.InferOutput<typeof ReindexOutcomeSchema>;
export type ReindexInvoker = (request: ReindexRequest) => Promise<unknown>;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Chunks a chapter and hashes each chunk so the backend can skip unchanged saves. */
export async function buildReindexRequest(page: Page): Promise<ReindexRequest> {
  const chunks = await chunkText(page.content);
  const hashed = await Promise.all(
    chunks.map(async (chunk) => ({
      sectionIndex: chunk.sectionIndex,
      sectionTitle: chunk.sectionTitle,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      contentHash: await sha256Hex(chunk.content),
      tokenCount: Math.ceil(chunk.content.length / CHARS_PER_TOKEN),
    })),
  );
  return {
    ownerId: page.ownerId,
    sourceType: "draft",
    sourceId: page.id,
    bookId: page.bookId,
    kind: "canon",
    docType: "manuscript",
    chunks: hashed,
  };
}

export interface DocumentReindexer {
  schedule(page: Page): void;
  flush(pageId: string): void;
  flushAll(): void;
  cancel(pageId: string): void;
}

async function runReindex(page: Page, invoker: ReindexInvoker): Promise<ReindexOutcome> {
  const request = await buildReindexRequest(page);
  return v.parse(ReindexOutcomeSchema, await invoker(request));
}

/**
 * One debounce timer per chapter. Rapid saves collapse to one `invoker` call with the latest text.
 * Failures surface via `onError` and are never swallowed.
 */
export function createDocumentReindexer(
  invoker: ReindexInvoker,
  onError: (error: unknown) => void,
  delayMs = REINDEX_DELAY_MS,
): DocumentReindexer {
  const debouncer = createKeyedDebouncer<Page>(delayMs, (_pageId, page) => {
    runReindex(page, invoker).catch(onError);
  });
  return {
    schedule: (page) => debouncer.schedule(page.id, page),
    flush: (pageId) => debouncer.flush(pageId),
    flushAll: () => debouncer.flushAll(),
    cancel: (pageId) => debouncer.cancel(pageId),
  };
}

async function tauriInvoker(request: ReindexRequest): Promise<unknown> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke("reindex_document", { request });
}

/** App-wide instance. Call `documentReindexer.schedule(page)` from the chapter save path. */
export const documentReindexer = createDocumentReindexer(tauriInvoker, (error) => {
  console.error("Reindex failed", error);
});
