import { describe, expect, it } from "bun:test";

import { buildReindexRequest, createDocumentReindexer, type ReindexRequest } from "@/lib/reindex";
import type { Page } from "@/types";

const LONG_TEXT = "The treaty of Westmark changed trade across all five northern ports. ".repeat(
  60,
);

function page(content: string): Page {
  return {
    id: "p1",
    ownerId: "local",
    bookId: "b1",
    title: "Ch 1",
    content,
    isDraft: true,
    summary: "",
    flowBullets: "",
    flowUpdatedAtWord: 0,
    position: 0,
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
  };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("buildReindexRequest", () => {
  it("property: chunk indexes are 0..n-1 unique, hashes are sha256 hex, hash is content-determined", async () => {
    const request = await buildReindexRequest(page(LONG_TEXT));
    expect(request.chunks.length).toBeGreaterThan(1);
    expect(request.chunks.map((c) => c.chunkIndex)).toEqual(request.chunks.map((_, i) => i));
    for (const chunk of request.chunks) {
      expect(chunk.contentHash).toMatch(/^[0-9a-f]{64}$/);
      expect(chunk.tokenCount).toBeGreaterThan(0);
    }
    const again = await buildReindexRequest(page(LONG_TEXT));
    expect(again.chunks.map((c) => c.contentHash)).toEqual(
      request.chunks.map((c) => c.contentHash),
    );
    expect(request.sourceId).toBe("p1");
    expect(request.docType).toBe("manuscript");
  });

  it("empty chapter yields zero chunks", async () => {
    const request = await buildReindexRequest(page("  \n "));
    expect(request.chunks).toEqual([]);
  });
});

describe("createDocumentReindexer", () => {
  it("collapses a burst of saves into one invoke carrying the latest text", async () => {
    const calls: ReindexRequest[] = [];
    const reindexer = createDocumentReindexer(
      async (request) => {
        calls.push(request);
        return { status: "replaced", version: 1 };
      },
      (error) => {
        throw error;
      },
      30,
    );

    for (const text of ["draft one", "draft two", "final text here"]) {
      reindexer.schedule(page(text));
    }
    await wait(90);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.chunks[0]?.content).toBe("final text here");
  });

  it("reports invoke failures through onError instead of swallowing them", async () => {
    const errors: unknown[] = [];
    const reindexer = createDocumentReindexer(
      async () => {
        throw new Error("db busy");
      },
      (error) => {
        errors.push(error);
      },
      10,
    );
    reindexer.schedule(page("hello world"));
    await wait(60);
    expect(errors).toHaveLength(1);
  });

  it("rejects malformed backend replies via the outcome schema", async () => {
    const errors: unknown[] = [];
    const reindexer = createDocumentReindexer(
      async () => ({ status: "weird" }),
      (error) => {
        errors.push(error);
      },
      10,
    );
    reindexer.schedule(page("hello world"));
    await wait(60);
    expect(errors).toHaveLength(1);
  });
});
