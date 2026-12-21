import { describe, expect, it } from "bun:test";
import * as v from "valibot";

import { createNote, supersedeNote } from "@/lib/note";
import type { RagChunk } from "@/types";
import {
  NoteSchema,
  RagChunkSchema,
  RagChunkSearchFilterSchema,
  SaveNoteToolInputSchema,
} from "@/validators";

const BASE_CHUNK: RagChunk = {
  rowid: 1,
  id: "chunk-1",
  ownerId: "user-1",
  sourceType: "story_doc",
  sourceId: "doc-1",
  bookId: "book-1",
  kind: "canon",
  docType: "character",
  chunkLevel: "detail",
  sectionIndex: 0,
  sectionTitle: "Appearance",
  chunkIndex: 0,
  content: "Mara wears an emerald cloak.",
  contentHash: "sha256-abc",
  tokenCount: 6,
  version: 1,
  isCurrent: true,
  validFrom: "2026-12-20T00:00:00.000Z",
  supersededAt: null,
  updatedAt: "2026-12-20T00:00:00.000Z",
};

describe("RagChunk temporal schema and search filters", () => {
  it("accepts a valid current chunk and a valid superseded chunk", () => {
    expect(v.parse(RagChunkSchema, BASE_CHUNK)).toEqual(BASE_CHUNK);

    const superseded: RagChunk = {
      ...BASE_CHUNK,
      isCurrent: false,
      supersededAt: "2026-12-20T01:00:00.000Z",
    };
    expect(v.parse(RagChunkSchema, superseded)).toEqual(superseded);
  });

  it("rejects inconsistent temporal states or invalid version numbers", () => {
    expect(() =>
      v.parse(RagChunkSchema, {
        ...BASE_CHUNK,
        isCurrent: true,
        supersededAt: "2026-12-20T01:00:00.000Z",
      }),
    ).toThrow();
    expect(() =>
      v.parse(RagChunkSchema, { ...BASE_CHUNK, isCurrent: false, supersededAt: null }),
    ).toThrow();
    expect(() => v.parse(RagChunkSchema, { ...BASE_CHUNK, version: 0 })).toThrow();
  });

  it("validates docType search filters and defaults includeSuperseded to false", () => {
    const parsed = v.parse(RagChunkSearchFilterSchema, {
      ownerId: "user-1",
      docType: "character",
    });
    expect(parsed.docType).toBe("character");
    expect(parsed.includeSuperseded).toBe(false);
    expect(parsed.limit).toBe(4);
  });
});

describe("Note creation and superseding", () => {
  it("creates a v1 current note with optional chunkId pointer", () => {
    const note = createNote({
      ownerId: "user-1",
      bookId: "book-1",
      chunkId: "chunk-42",
      kind: "canon_fact",
      source: "user_confirmed",
      content: "  Kael carries an iron compass.  ",
    });

    expect(v.parse(NoteSchema, note)).toEqual(note);
    expect(note.chunkId).toBe("chunk-42");
    expect(note.version).toBe(1);
    expect(note.isCurrent).toBe(true);
    expect(note.supersededAt).toBeNull();
    expect(note.content).toBe("Kael carries an iron compass.");
  });

  it("supersedes a current note into version + 1 while archiving the previous version", () => {
    const v1 = createNote({
      ownerId: "user-1",
      bookId: "book-1",
      chunkId: "chunk-1",
      kind: "canon_fact",
      source: "user_stated",
      content: "Kael carries an iron compass.",
    });
    const ts = "2026-12-20T18:30:00.000Z";
    const { superseded, next } = supersedeNote(
      v1,
      { content: "Kael lost the iron compass in Chapter 4.", chunkId: "chunk-9" },
      ts,
    );

    expect(superseded.version).toBe(1);
    expect(superseded.isCurrent).toBe(false);
    expect(superseded.supersededAt).toBe(ts);
    expect(next.version).toBe(2);
    expect(next.isCurrent).toBe(true);
    expect(next.chunkId).toBe("chunk-9");
    expect(() => supersedeNote(superseded, { content: "Double supersede" })).toThrow();
  });
});

describe("SaveNote tool validation", () => {
  it("validates save_note tool payloads", () => {
    const toolPayload = v.parse(SaveNoteToolInputSchema, {
      kind: "style_pref",
      text: "Third-person limited, past tense, zero em-dashes.",
      source: "user_stated",
    });
    expect(toolPayload.kind).toBe("style_pref");
  });
});
