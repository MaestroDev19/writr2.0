import { describe, expect, it } from "bun:test";

import { libraryEntryBuilder, metadataBuilder } from "@/lib/library";
import type { ImportedFileSource } from "@/types/filehandler";
import type { ImportedWebSource } from "@/types/sourcehandler";

describe("metadataBuilder and libraryEntryBuilder", () => {
  it("builds paste entry from raw string", () => {
    const entry = libraryEntryBuilder("  Line one\n\nLine two  ", {
      ownerId: "user-1",
      title: "My Paste",
    });
    expect(entry.ownerId).toBe("user-1");
    expect(entry.title).toBe("My Paste");
    expect(entry.content).toBe("Line one\n\nLine two");
    expect(entry.excerpt).toBe("Line one Line two");
    expect(entry.metadata?.source).toBe("manual");
    expect(entry.metadata?.createdAt).toBe(entry.updatedAt);
  });

  it("builds web entry with sourceUrl and fetchedAt", () => {
    const web: ImportedWebSource = {
      title: "Trebuchet History",
      content: "# Trebuchets\n\nCounterweight siege engine.",
      metadata: {
        sourceUrl: "https://example.com/trebuchet",
        fetchedAt: "2026-12-02T12:00:00.000Z",
      },
    };
    const entry = libraryEntryBuilder(web, { ownerId: "user-1" });
    expect(entry.ownerId).toBe("user-1");
    expect(entry.title).toBe("Trebuchet History");
    expect(entry.category).toBe("research");
    expect(entry.group).toBe("research");
    expect(entry.metadata).toEqual({
      source: "web",
      sourceUrl: "https://example.com/trebuchet",
      fetchedAt: "2026-12-02T12:00:00.000Z",
      createdAt: entry.updatedAt,
    });
  });

  it("builds file entry with fileName and extension", () => {
    const file: ImportedFileSource = {
      title: "Chapter 1",
      content: "It was a dark night.",
      extension: "docx",
    };
    const meta = metadataBuilder(file, "2026-12-02T12:00:00.000Z");
    expect(meta).toEqual({
      source: "manual",
      fileName: "Chapter 1.docx",
      extension: "docx",
      createdAt: "2026-12-02T12:00:00.000Z",
    });

    const entry = libraryEntryBuilder(file, {
      ownerId: "user-1",
      category: "story",
      tags: ["draft"],
    });
    expect(entry.ownerId).toBe("user-1");
    expect(entry.title).toBe("Chapter 1");
    expect(entry.group).toBe("story");
    expect(entry.tags).toEqual(["draft"]);
  });
});
