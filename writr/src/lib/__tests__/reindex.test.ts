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
  it("property: preserves raw markdown content and document identity for Rust chunker", () => {
    const request = buildReindexRequest(page(LONG_TEXT));
    expect(request.content).toBe(LONG_TEXT);
    expect(request.sourceId).toBe("p1");
    expect(request.bookId).toBe("b1");
    expect(request.ownerId).toBe("local");
    expect(request.sourceType).toBe("draft");
    expect(request.docType).toBe("manuscript");
  });

  it("preserves empty content so Rust supersedes prior chunks", () => {
    const request = buildReindexRequest(page(""));
    expect(request.content).toBe("");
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
    expect(calls[0]?.content).toBe("final text here");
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
