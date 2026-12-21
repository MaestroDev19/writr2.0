import { describe, expect, it } from "bun:test";

import { resolveSourceKind } from "@/lib/library-store";
import {
  detectSupportedExtension,
  ingestLocalFileSource,
  ingestPastedTextSource,
  ingestWebUrlSource,
} from "@/lib/source-import";

describe("source-import text and file pipelines", () => {
  it("detects supported extensions and rejects unsupported files", () => {
    expect(detectSupportedExtension("notes.md")).toBe("md");
    expect(detectSupportedExtension("chapter.DOCX")).toBe("docx");
    expect(detectSupportedExtension("plain.txt")).toBe("txt");
    expect(() => detectSupportedExtension("archive.pdf")).toThrow("Unsupported file type");
  });

  it("ingests pasted text via sourcehandler and libraryEntryBuilder", () => {
    const entry = ingestPastedTextSource("  Watch Schedule  ", "  First bell rings at midnight.  ");
    expect(entry.title).toBe("Watch Schedule");
    expect(entry.content).toBe("First bell rings at midnight.");
    expect(entry.group).toBe("research");
    expect(entry.category).toBe("research");
    expect(resolveSourceKind(entry)).toBe("research");
  });

  it("ingests .txt and .md File objects via filehandler", async () => {
    const mdFile = new File(["# Lock Nine\n\nBrackish sluice gate notes."], "lock-nine.md", {
      type: "text/markdown",
    });
    const entry = await ingestLocalFileSource(mdFile);
    expect(entry.title).toBe("lock-nine");
    expect(entry.metadata?.extension).toBe("md");
    expect(resolveSourceKind(entry)).toBe("md");
  });

  it("rejects non-public or malformed web URLs before network fetch", async () => {
    await expect(ingestWebUrlSource("http://127.0.0.1:8080/secret")).rejects.toThrow();
    await expect(ingestWebUrlSource("not-a-url")).rejects.toThrow();
  });
});
