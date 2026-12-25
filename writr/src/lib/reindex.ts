import { invoke } from "@tauri-apps/api/core";
import * as v from "valibot";

import { createKeyedDebouncer } from "@/lib/debounce";
import type { Page } from "@/types";

/** Trailing debounce for re-indexing. Disk save stays instant and is never debounced. */
export const REINDEX_DELAY_MS = 750;

/** Mirrors Rust `ReindexMarkdownRequest` (camelCase, `deny_unknown_fields`). */
export interface ReindexRequest {
  ownerId: string;
  sourceType: "draft";
  sourceId: string;
  bookId: string;
  kind: "canon";
  docType: "manuscript";
  content: string;
}

export const ReindexOutcomeSchema = v.object({
  status: v.picklist(["replaced", "superseded"]),
  version: v.optional(v.number()),
  unchanged: v.optional(v.boolean()),
});

export type ReindexOutcome = v.InferOutput<typeof ReindexOutcomeSchema>;
export type ReindexInvoker = (request: ReindexRequest) => Promise<unknown>;

/** Builds the lightweight payload sent to Rust, where `julienne` chunks and hashes off-thread. */
export function buildReindexRequest(page: Page): ReindexRequest {
  return {
    ownerId: page.ownerId,
    sourceType: "draft",
    sourceId: page.id,
    bookId: page.bookId,
    kind: "canon",
    docType: "manuscript",
    content: page.content,
  };
}

export interface DocumentReindexer {
  schedule(page: Page): void;
  flush(pageId: string): void;
  flushAll(): void;
  cancel(pageId: string): void;
}

async function runReindex(page: Page, invoker: ReindexInvoker): Promise<ReindexOutcome> {
  const request = buildReindexRequest(page);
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

function tauriInvoker(request: ReindexRequest): Promise<unknown> {
  return invoke("reindex_document", { request });
}

/** App-wide instance. Call `documentReindexer.schedule(page)` from the chapter save path. */
export const documentReindexer = createDocumentReindexer(tauriInvoker, (error) => {
  console.error("Reindex failed", error);
});
